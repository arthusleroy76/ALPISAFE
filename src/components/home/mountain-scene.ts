/** Scène Three.js de l'accueil. Chargée à la demande : ce module est le seul à importer `three`. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, LinearSRGBColorSpace, Mesh, NormalBlending,
  PerspectiveCamera, Scene, ShaderMaterial, Sprite, SpriteMaterial, SRGBColorSpace, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { flightPose, HOME_RIG, portraitDistance, posePosition, verticalFov, type Pose } from "@/domain/home/camera";
import { toWorld, type Relief } from "@/domain/home/relief";
import { drapedRoute, THREAD_CONTROLS } from "@/domain/home/route";
import type { SceneColors } from "./scene-colors";

/** Hauteurs accentuées pour l'illustration (la légende de l'accueil le dit). */
const EXAGGERATION = 1.3;
const THREAD = { lift: 0.4, core: 0.055, glow: 0.28, head: 1.25 };

export type SceneView = { progress: number; turn: number; tilt: number; drawn: number; time: number; head: boolean };

export type MountainScene = {
  resize: (width: number, height: number, pixelRatio: number) => void;
  setColors: (colors: SceneColors) => void;
  render: (view: SceneView) => void;
  /** Position à l'écran (en pixels CSS de la scène) du bout du fil pour une progression donnée. */
  threadEnd: (progress: number) => { x: number; y: number };
  dispose: () => void;
};

function terrainGeometry(relief: Relief) {
  const { cols, rows, heights } = relief;
  const positions = new Float32Array(cols * rows * 3);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) positions.set(toWorld(relief, c / (cols - 1), r / (rows - 1), EXAGGERATION), (r * cols + c) * 3);
  }
  const indices = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let i = 0;
  for (let r = 0; r < rows - 1; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = r * cols + c;
      indices.set([a, a + cols, a + 1, a + 1, a + cols, a + cols + 1], i);
      i += 6;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("elevation", new BufferAttribute(Float32Array.from(heights), 1));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}

const TERRAIN_VERTEX = /* glsl */ `
  attribute float elevation;
  varying float vElevation;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vElevation = elevation;
    vNormal = normal;
    vWorld = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Même vocabulaire que la carte : teintes par altitude et pente, soleil rasant, courbes tous les 100 m.
const TERRAIN_FRAGMENT = /* glsl */ `
  uniform vec3 uLand, uWood, uForest, uRock, uSnow, uContour, uContourStrong, uShadow, uHighlight, uHaze;
  uniform vec2 uHalf, uFog;
  uniform float uSnowLift;
  varying float vElevation;
  varying vec3 vNormal;
  varying vec3 vWorld;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float contourLine(float value, float width) {
    float spread = max(fwidth(value), 1e-4);
    float line = 1.0 - smoothstep(0.0, width, abs(fract(value - 0.5) - 0.5) / spread);
    return line * (1.0 - smoothstep(0.22, 0.55, spread));
  }

  void main() {
    vec3 n = normalize(vNormal);
    float steep = 1.0 - n.y;
    float grain = (noise(vWorld.xz * 2.6) - 0.5) * 320.0 + (noise(vWorld.xz * 9.0) - 0.5) * 120.0;
    vec3 color = uLand;
    // Alpages et forêts en bas, rocher dans les pentes, neige sur les replats d'altitude.
    float low = 1.0 - smoothstep(1500.0, 2500.0, vElevation + grain);
    color = mix(color, mix(uWood, uForest, low * 0.7), low * (1.0 - smoothstep(0.36, 0.6, steep)));
    color = mix(color, mix(uRock, uContourStrong, 0.32), smoothstep(0.14, 0.44, steep + smoothstep(2400.0, 3100.0, vElevation) * 0.16));
    float snow = smoothstep(2800.0, 3150.0, vElevation + grain) * (1.0 - smoothstep(0.3, 0.52, steep + grain * 0.0002));
    color = mix(color, mix(uSnow, uHighlight, uSnowLift), snow);
    // Soleil rasant venu du sud : les versants se détachent les uns des autres.
    float light = dot(n, normalize(vec3(0.05, 0.46, 0.86)));
    color = mix(color, uShadow, clamp((0.7 - light) * 0.72, 0.0, 0.68));
    color = mix(color, uHighlight, clamp((light - 0.72) * 1.4, 0.0, 0.55));
    color = mix(color, uContour, contourLine(vElevation / 100.0, 1.1) * 0.6);
    color = mix(color, uContourStrong, contourLine(vElevation / 500.0, 1.5) * 0.85);
    color = mix(color, uHaze, smoothstep(uFog.x, uFog.y, distance(vWorld, cameraPosition)) * 0.86);
    vec2 edge = abs(vWorld.xz) / uHalf;
    float rim = pow(pow(edge.x, 4.0) + pow(edge.y, 4.0), 0.25);
    gl_FragColor = vec4(color, 1.0 - smoothstep(0.74, 1.0, rim));
  }
`;

const THREAD_VERTEX = /* glsl */ `
  uniform float uGrow;
  varying float vAlong;
  varying float vFacing;
  void main() {
    vAlong = uv.x;
    vec4 seen = modelViewMatrix * vec4(position + normal * uGrow, 1.0);
    vFacing = abs(dot(normalize(normalMatrix * normal), normalize(-seen.xyz)));
    gl_Position = projectionMatrix * seen;
  }
`;

const CORE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uDrawn;
  varying float vAlong;
  varying float vFacing;
  void main() {
    if (vAlong > uDrawn) discard;
    float head = smoothstep(uDrawn - 0.07, uDrawn, vAlong);
    gl_FragColor = vec4(mix(uColor, vec3(1.0), head * 0.5 + pow(vFacing, 8.0) * 0.28), 1.0);
  }
`;

const GLOW_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uDrawn;
  uniform float uStrength;
  varying float vAlong;
  varying float vFacing;
  void main() {
    if (vAlong > uDrawn) discard;
    float head = smoothstep(uDrawn - 0.18, uDrawn, vAlong);
    float fadeIn = smoothstep(0.0, 0.025, vAlong);
    gl_FragColor = vec4(uColor, pow(vFacing, 2.4) * uStrength * fadeIn * (0.7 + 0.6 * head));
  }
`;

/** Les couleurs restent celles des tokens : aucun passage en espace linéaire dans nos shaders. */
const raw = (hex: string) => new Color().setStyle(hex, LinearSRGBColorSpace);

function glowTexture(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.14, "#ffffff");
  gradient.addColorStop(0.24, color);
  gradient.addColorStop(0.5, `${color}55`);
  gradient.addColorStop(1, `${color}00`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function createMountainScene(canvas: HTMLCanvasElement, relief: Relief, initial: SceneColors): MountainScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.5, 200);
  const probe = new PerspectiveCamera(34, 1, 0.5, 200);
  const size = { width: 1, height: 1 };

  const terrain = new ShaderMaterial({
    vertexShader: TERRAIN_VERTEX,
    fragmentShader: TERRAIN_FRAGMENT,
    transparent: true,
    uniforms: {
      uLand: { value: new Color() }, uWood: { value: new Color() }, uForest: { value: new Color() }, uRock: { value: new Color() }, uSnow: { value: new Color() },
      uContour: { value: new Color() }, uContourStrong: { value: new Color() }, uShadow: { value: new Color() }, uHighlight: { value: new Color() },
      uHaze: { value: new Color() }, uHalf: { value: new Vector2(relief.width / 2, relief.depth / 2) }, uFog: { value: new Vector2(20, 55) }, uSnowLift: { value: 0.5 },
    },
  });
  const ground = new Mesh(terrainGeometry(relief), terrain);

  const route = drapedRoute(relief, THREAD_CONTROLS, 220, THREAD.lift, EXAGGERATION);
  const curve = new CatmullRomCurve3(route.map(({ position }) => new Vector3(...position)), false, "centripetal");
  const shared = { uColor: { value: new Color() }, uDrawn: { value: 0 } };
  const core = new ShaderMaterial({ vertexShader: THREAD_VERTEX, fragmentShader: CORE_FRAGMENT, uniforms: { ...shared, uGrow: { value: 0 } } });
  const halo = new ShaderMaterial({
    vertexShader: THREAD_VERTEX, fragmentShader: GLOW_FRAGMENT, transparent: true, depthWrite: false,
    uniforms: { ...shared, uGrow: { value: 0 }, uStrength: { value: 0.6 } },
  });
  const coreMesh = new Mesh(new TubeGeometry(curve, 640, THREAD.core, 8), core);
  const haloMesh = new Mesh(new TubeGeometry(curve, 640, THREAD.glow, 12), halo);
  const headMaterial = new SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false });
  const head = new Sprite(headMaterial);
  // Ordre fixe : relief, halo, tête.
  haloMesh.renderOrder = 2;
  head.renderOrder = 3;
  ground.renderOrder = 1;
  scene.add(ground, coreMesh, haloMesh, head);

  function setColors(colors: SceneColors) {
    const u = terrain.uniforms;
    for (const [uniform, hex] of [
      [u.uLand, colors.land], [u.uWood, colors.wood], [u.uForest, colors.forest], [u.uRock, colors.rock], [u.uSnow, colors.snow], [u.uContour, colors.contour],
      [u.uContourStrong, colors.contourStrong], [u.uShadow, colors.shadow], [u.uHighlight, colors.highlight], [u.uHaze, colors.haze],
    ] as const) uniform.value.copy(raw(hex));
    u.uSnowLift.value = colors.dark ? 0.45 : 0.62;
    shared.uColor.value.copy(raw(colors.thread));
    // Sur fond sombre la lueur s'additionne ; sur fond clair elle se superpose, sinon elle blanchit.
    halo.blending = headMaterial.blending = colors.dark ? AdditiveBlending : NormalBlending;
    halo.uniforms.uStrength.value = colors.dark ? 0.85 : 0.72;
    headMaterial.map?.dispose();
    headMaterial.map = glowTexture(colors.thread);
    headMaterial.needsUpdate = true;
  }

  function frame(target: PerspectiveCamera, pose: Pose, progress: number) {
    const { width, height } = size;
    const aspect = width / height;
    target.fov = verticalFov(aspect);
    target.aspect = aspect;
    target.position.set(...posePosition({ ...pose, distance: pose.distance * portraitDistance(aspect) }));
    target.lookAt(...pose.target);
    // Grand écran : le massif se place à droite, le texte garde la gauche. Écran en hauteur : il remonte
    // dans la fenêtre sous l'accroche, puis reprend le centre pendant le vol.
    const shiftX = aspect > 1.15 ? -width * 0.16 : 0;
    const shiftY = aspect < 0.8 ? height * (0.12 - 0.19 * progress) : 0;
    target.setViewOffset(width, height, shiftX, shiftY, width, height);
    target.updateProjectionMatrix();
    target.updateMatrixWorld();
  }

  setColors(initial);

  return {
    setColors,
    resize(width, height, pixelRatio) {
      size.width = Math.max(1, width);
      size.height = Math.max(1, height);
      renderer.setPixelRatio(Math.min(pixelRatio, 2));
      renderer.setSize(size.width, size.height, false);
    },
    render({ progress, turn, tilt, drawn, time, head: showHead }) {
      const pose = flightPose(HOME_RIG, progress, { azimuth: -turn, elevation: tilt });
      frame(camera, pose, progress);
      const distance = camera.position.distanceTo(new Vector3(...pose.target));
      terrain.uniforms.uFog.value.set(distance * 1.08, distance * 2.4);
      // Largeur à peu près constante à l'écran pendant l'approche.
      const scale = Math.min(1.2, Math.max(0.55, distance / HOME_RIG.start.distance));
      core.uniforms.uGrow.value = THREAD.core * (scale - 1);
      halo.uniforms.uGrow.value = THREAD.glow * (scale - 1);
      shared.uDrawn.value = drawn;
      head.visible = showHead;
      head.position.copy(curve.getPointAt(Math.min(1, Math.max(0, drawn))));
      head.scale.setScalar(THREAD.head * scale * (1 + 0.16 * Math.sin(time * 3.2)));
      renderer.render(scene, camera);
    },
    threadEnd(progress) {
      frame(probe, flightPose(HOME_RIG, progress), progress);
      const end = curve.getPointAt(1).project(probe);
      return { x: ((end.x + 1) / 2) * size.width, y: ((1 - end.y) / 2) * size.height };
    },
    dispose() {
      for (const mesh of [ground, coreMesh, haloMesh]) mesh.geometry.dispose();
      for (const material of [terrain, core, halo, headMaterial]) material.dispose();
      headMaterial.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
