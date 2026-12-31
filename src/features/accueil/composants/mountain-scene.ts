/** Scène Three.js de l'accueil, sur fond noir, de la nuit à l'aube. Chargée à la demande : seul ce fichier importe `three`. */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DataTexture, HalfFloatType, LinearFilter,
  LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points, RedFormat, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial,
  SRGBColorSpace, TubeGeometry, UnsignedByteType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { stopCamera, verticalFov } from "@/features/accueil/logique/camera";
import type { Stop } from "@/features/accueil/logique/journey";
import { openingShare, skyline, sunDip, type Ridge } from "@/features/accueil/logique/skyline";
import { isSoftwareRenderer } from "@/features/accueil/logique/quality";
import { groundHit, toWorld, type Relief } from "@/features/accueil/logique/relief";
import { bakedTrail, cameraTrack, drapedRoute, EXAGGERATION, THREAD_LIFT } from "@/features/accueil/logique/route";
import { boltPath, CALM, flashAt, strikeAt, weatherAt } from "@/features/accueil/logique/weather";
import type { SceneColors } from "./scene-colors";

/** Rayons du fil en km ; `ahead` le rapproche de l'œil (même point à l'écran) pour que le sol qu'il touche ne le mange pas. */
const THREAD = { core: 0.014, glow: 0.05, ahead: 0.12 };

export type SceneView = {
  stop: Stop;
  /** Rotation choisie à la main et parallaxe de la souris, en degrés. */
  turn: number;
  tilt: number;
  /** Position du pointeur à l'écran (-1 à 1), ou rien : la souris éclaire le relief. */
  pointer: { x: number; y: number } | null;
  time: number;
  animate: boolean;
};

export type MountainScene = {
  resize: (width: number, height: number, pixelRatio: number) => void;
  render: (view: SceneView) => void;
  /** Position à l'écran du point rouge (0 à 1) à la dernière image. */
  dot: () => { x: number; y: number };
  /** Crête entre deux abscisses de la toile, en pixels : à la dernière image, ou à la vue d'ouverture sans décalage. */
  ridge: (x0: number, x1: number) => Ridge;
  openingRidge: (stop: Stop, x0: number, x1: number) => Ridge;
  /** Descend les montagnes de `pixels` à l'ouverture (négatif : les monte) ; l'écart s'annule quand la caméra part. */
  shiftOpening: (pixels: number) => void;
  /** Sans carte graphique : image allégée, à redessiner moins souvent. */
  light: boolean;
  dispose: () => void;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
/** Pseudo-aléatoire reproductible : la scène est la même à chaque visite. */
const random = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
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

// Couleur du ciel dans une direction : la voûte la dessine, et le relief s'y fond à son bord au lieu de virer au noir.
const SKY_COLOR = /* glsl */ `
  uniform vec3 uHorizon, uHigh, uDay, uDisc, uNoon;
  vec3 skyColor(vec3 d, vec3 sunDir, float sun, float warm, float showDisc) {
    float away = distance(d, sunDir);
    float rise = max(d.y + 0.12, 0.0);
    float band = exp(-pow(rise / 0.2, 2.0)) * exp(-pow(away / 0.6, 2.0));
    float veil = exp(-pow(away / 0.42, 1.5));
    float halo = exp(-pow(away / 0.085, 1.3));
    // Bas sur l'horizon (warm élevé), le disque paraît un peu plus gros, comme à l'œil nu.
    float discSize = mix(0.012, 0.02, warm);
    float disc = 1.0 - smoothstep(discSize, discSize * 2.0, away);
    vec3 light = mix(uNoon, uHorizon, warm);
    vec3 color = uHorizon * band * 0.2 * warm + uHigh * veil * 0.1 * warm + light * halo * 0.42 + mix(uNoon, uDisc, warm) * disc * 1.25 * showDisc;
    color += uDay * (1.0 - warm) * 0.18 * smoothstep(-0.45, 0.15, d.y);
    return color * sun;
  }
`;

// Nuit : la neige accroche la lune, les arêtes se détachent, les vallées se fondent dans le noir.
// Le point rouge éclaire les pentes qu'il frôle ; la souris révèle les courbes de niveau.
const TERRAIN_FRAGMENT = /* glsl */ `
  uniform vec3 uRock, uMoon, uSnow, uRim, uContour, uRed, uHead, uCursor;
  uniform vec3 uSkyDir;
  uniform float uSkySun, uSkyWarm;
  ${SKY_COLOR}
  uniform vec2 uHalf, uFog;
  uniform float uCursorPower, uDim, uFlash;
  uniform vec3 uFlashColor, uFlashAt;
  uniform vec3 uSunColor, uSunDir;
  uniform float uSun, uShadows, uRange;
  uniform sampler2D uGround;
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
    return line * (1.0 - smoothstep(0.2, 0.5, spread));
  }

  // Ombre portée : on remonte vers le soleil en lisant la hauteur du relief ; un sommet sur le chemin cache la lumière.
  float sunReach(vec3 from) {
    float lit = 1.0;
    float t = 0.16;
    vec2 size = uHalf * 2.0;
    vec2 texels = vec2(textureSize(uGround, 0));
    for (int i = 0; i < 28; i++) {
      vec3 p = from + uSunDir * t;
      vec2 uv = (p.xz / size + 0.5) * (texels - 1.0) / texels + 0.5 / texels;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
      float clearance = p.y - texture2D(uGround, uv).r * uRange;
      lit = min(lit, clamp(0.6 + clearance * 7.0 / t, 0.0, 1.0));
      if (lit <= 0.0) break;
      t += 0.1 + t * 0.09;
    }
    return lit;
  }

  void main() {
    vec3 n = normalize(vNormal);
    float steep = 1.0 - n.y;
    float grain = (noise(vWorld.xz * 2.4) - 0.5) * 300.0 + (noise(vWorld.xz * 11.0) - 0.5) * 140.0;
    vec3 toEye = normalize(cameraPosition - vWorld);
    float moon = max(dot(n, normalize(vec3(-0.35, 0.55, 0.76))), 0.0);
    float height = smoothstep(1300.0, 3300.0, vElevation);

    vec3 color = mix(uRock, uMoon, pow(moon, 1.7) * (0.35 + 0.65 * height));
    float snow = smoothstep(2750.0, 3200.0, vElevation + grain) * (1.0 - smoothstep(0.32, 0.6, steep + grain * 0.0003));
    color = mix(color, uSnow * (0.12 + 0.88 * pow(moon, 1.4)), snow * 0.85);
    float rim = pow(1.0 - clamp(dot(n, toEye), 0.0, 1.0), 3.0);
    color += uRim * rim * height * 0.42;

    float minor = contourLine(vElevation / 100.0, 1.1);
    float major = contourLine(vElevation / 500.0, 1.4);
    float lines = minor * 0.07 + major * 0.22;
    float cursor = exp(-pow(distance(vWorld.xz, uCursor.xz) / 1.5, 2.0)) * uCursorPower;
    color += uContour * lines * (0.35 + 0.65 * height) * (1.0 + cursor * 7.0);
    color += uRim * cursor * 0.055;

    vec3 toHead = uHead - vWorld;
    float reach = exp(-pow(length(toHead) / 1.15, 2.0));
    color += uRed * reach * (0.06 + 0.5 * max(dot(n, normalize(toHead)), 0.0) + minor * 0.5);

    color *= mix(0.3, 1.0, smoothstep(1150.0, 2300.0, vElevation));
    // Soleil : les versants qui lui font face s'éclairent, les sommets et la neige davantage ; les autres et les
    // vallées cachées par une crête restent dans une ombre bleutée. Tôt et tard, les cimes rougeoient.
    if (uSun > 0.005) {
      float facing = max(dot(n, uSunDir), 0.0);
      float reach = facing > 0.0 && uShadows > 0.5 ? sunReach(vWorld + vec3(0.0, 0.03, 0.0)) : 1.0;
      float direct = pow(facing, 2.2) * reach;
      // Contre-jour : les versants à l'ombre s'assombrissent franchement, les arêtes vues de biais accrochent un liseré.
      color *= 1.0 - uSun * 0.62 * (1.0 - smoothstep(0.0, 0.45, direct));
      color += uSunColor * uSun * direct * (0.05 + 0.68 * height) * (0.75 + 0.6 * snow);
      color += uSunColor * uSun * pow(rim, 0.8) * reach * height * 0.16;
    }
    // Sous les nuages la lune pâlit ; l'éclair allume un instant les pentes tournées vers le ciel, surtout près de lui.
    color *= 1.0 - uDim * 0.45;
    float strikeNear = exp(-pow(distance(vWorld.xz, uFlashAt.xz) / 7.0, 2.0));
    color += uFlashColor * uFlash * (0.07 + 0.3 * strikeNear) * (0.25 + 0.75 * max(n.y, 0.0)) * (0.35 + 0.65 * height);
    // Loin et sur les bords, le relief se fond dans le ciel derrière lui (noir la nuit, orangé à l'aube) : pas de coupure visible. Sans le disque : le soleil reste derrière les crêtes.
    vec2 edge = abs(vWorld.xz) / uHalf;
    float keep = (1.0 - smoothstep(uFog.x, uFog.y, distance(vWorld, cameraPosition)))
      * (1.0 - smoothstep(0.72, 0.99, pow(pow(edge.x, 4.0) + pow(edge.y, 4.0), 0.25)));
    vec3 behind = skyColor(normalize(vWorld - cameraPosition), uSkyDir, uSkySun, uSkyWarm, 0.0);
    gl_FragColor = vec4(mix(behind, color, keep), 1.0);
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
    seen.xyz -= normalize(seen.xyz) * ${THREAD.ahead.toFixed(3)};
    gl_Position = projectionMatrix * seen;
  }
`;

// Fil très fin : l'éclat vient de valeurs au-dessus de 1, que le halo (« bloom ») étale.
const CORE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uDrawn;
  varying float vAlong;
  varying float vFacing;
  void main() {
    if (vAlong > uDrawn) discard;
    float trail = smoothstep(uDrawn - 0.09, uDrawn, vAlong);
    gl_FragColor = vec4(uColor * (2.1 + 3.2 * trail) + vec3(1.0, 0.55, 0.5) * pow(trail, 3.0) * 1.8, 1.0);
  }
`;

const GLOW_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uDrawn;
  varying float vAlong;
  varying float vFacing;
  void main() {
    if (vAlong > uDrawn) discard;
    float trail = smoothstep(uDrawn - 0.16, uDrawn, vAlong);
    // Avec l'anticrénelage, la valeur est parfois extrapolée sous zéro : pow() donnerait un pixel indéfini,
    // que le halo étale sur toute l'image.
    gl_FragColor = vec4(uColor * 1.4, pow(clamp(vFacing, 0.0, 1.0), 2.2) * (0.16 + 0.34 * trail));
  }
`;

// La poussière de neige dérive et se replie autour de la cible : un volume sans bord.
const DUST_VERTEX = /* glsl */ `
  attribute float seed;
  uniform float uTime, uScale, uFall;
  uniform vec3 uCenter;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.x += uTime * 0.12 + sin(uTime * 0.4 + seed * 30.0) * 0.25;
    p.y += sin(uTime * 0.23 + seed * 17.0) * 0.35 - uFall * (0.6 + 0.8 * seed);
    p = uCenter + mod(p - uCenter + vec3(9.0, 4.0, 9.0), vec3(18.0, 8.0, 18.0)) - vec3(9.0, 4.0, 9.0);
    vec4 seen = modelViewMatrix * vec4(p, 1.0);
    vAlpha = (0.25 + 0.75 * seed) * smoothstep(0.8, 3.5, -seen.z) * (1.0 - smoothstep(14.0, 24.0, -seen.z));
    gl_PointSize = (1.0 + 2.6 * seed) * uScale * (9.0 / -seen.z);
    gl_Position = projectionMatrix * seen;
  }
`;

// Pluie : de courts traits obliques qui tombent vite et se replient autour de la cible, comme la neige.
const RAIN_VERTEX = /* glsl */ `
  attribute float seed;
  attribute float tip;
  uniform float uTime;
  uniform vec3 uCenter;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.y -= uTime * (9.0 + 4.0 * seed);
    p.x -= uTime * 1.6;
    p = uCenter + mod(p - uCenter + vec3(9.0, 4.0, 9.0), vec3(18.0, 8.0, 18.0)) - vec3(9.0, 4.0, 9.0);
    p += tip * vec3(-0.04, -0.28, 0.0);
    vec4 seen = modelViewMatrix * vec4(p, 1.0);
    vAlpha = (0.35 + 0.65 * seed) * (1.0 - tip * 0.85) * smoothstep(0.8, 3.0, -seen.z) * (1.0 - smoothstep(12.0, 20.0, -seen.z));
    gl_Position = projectionMatrix * seen;
  }
`;

const RAIN_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() { gl_FragColor = vec4(uColor, vAlpha * uOpacity); }
`;

// Voûte nuageuse : derrière le relief, elle ne cache que le ciel. L'éclair l'allume de l'intérieur.
const CLOUD_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CLOUD_FRAGMENT = /* glsl */ `
  uniform float uTime, uClouds, uFlash;
  uniform vec3 uColor, uLit, uFlashColor, uFlashDir;
  varying vec3 vDir;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) { sum += amp * noise(p); p = p * 2.03 + 7.1; amp *= 0.5; }
    return sum;
  }
  void main() {
    vec3 d = normalize(vDir);
    // max() : pas de division par un nombre nul ou négatif sous l'horizon.
    vec2 sky = d.xz / max(d.y + 0.35, 0.05);
    float density = fbm(sky * 1.6 + vec2(uTime * 0.018, uTime * 0.006));
    float cover = smoothstep(0.62 - 0.22 * uClouds, 0.95 - 0.2 * uClouds, density) * uClouds;
    cover *= smoothstep(-0.12, 0.12, d.y);
    float lit = exp(-pow(distance(d, uFlashDir) / 0.35, 2.0));
    vec3 color = mix(uColor, uLit, density * 0.6) + uFlashColor * uFlash * (0.25 + 1.6 * lit) * density;
    gl_FragColor = vec4(color, cover * 0.92);
  }
`;

// Soleil : un disque doux et son halo ; près de l'horizon le ciel s'embrase, plus haut il bleuit à peine
// (les textes blancs restent lisibles). Pas de bruit : peu coûteux.
const SUN_FRAGMENT = /* glsl */ `
  uniform float uSun, uWarm;
  uniform vec3 uSunDir;
  varying vec3 vDir;
  ${SKY_COLOR}
  void main() {
    gl_FragColor = vec4(skyColor(normalize(vDir), uSunDir, uSun, uWarm, 1.0), 1.0);
  }
`;

// Mer de nuages : des nappes superposées qui montent des vallées. Chacune lit la hauteur du sol sous elle
// pour s'effilocher contre les pentes au lieu de les couper net.
const SEA_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;

const SEA_FRAGMENT = /* glsl */ `
  uniform float uTime, uSea, uSun, uWarm, uRange, uLayer;
  uniform sampler2D uGround;
  uniform vec2 uSize, uHalf, uFog;
  uniform vec3 uShade, uLit, uNoon, uSunDir;
  varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 5; i++) { sum += amp * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; amp *= 0.5; }
    return sum;
  }
  void main() {
    vec2 drift = vec2(uTime * 0.035, uTime * 0.012) * (1.0 + uLayer * 0.4);
    vec2 p = vWorld.xz * (0.5 + uLayer * 0.22) + drift + uLayer * 11.0;
    // Les volutes se déforment elles-mêmes : des bords moins réguliers qu'un bruit simple.
    vec2 curl = vec2(fbm(p * 0.7 + uTime * 0.015), fbm(p * 0.7 + 5.2 - uTime * 0.012)) - 0.5;
    float billow = fbm(p + curl * 1.8);
    float wisp = fbm(vWorld.xz * 2.6 + curl * 2.5 + drift * 3.0);
    vec2 uv = (vWorld.xz / uSize + 0.5) * (vec2(textureSize(uGround, 0)) - 1.0) / vec2(textureSize(uGround, 0)) + 0.5 / vec2(textureSize(uGround, 0));
    float above = vWorld.y - texture2D(uGround, uv).r * uRange;
    // Contre la pente : le nuage s'amincit en lambeaux et s'éclaire sur son liseré.
    float shore = smoothstep(0.0, 0.34, above + (wisp - 0.55) * 0.34);
    float rim = (1.0 - smoothstep(0.05, 0.5, above)) * shore;
    float side = clamp((billow - fbm(p + curl * 1.8 + uSunDir.xz * 0.3)) * 3.5 + 0.5, 0.0, 1.0);
    vec3 light = mix(uNoon, uLit, uWarm);
    vec3 color = mix(uShade * (0.5 + 0.7 * billow), light, side * uSun * 0.8) + (light * uSun * 0.22 + uShade * 0.3) * rim * wisp;
    float body = smoothstep(0.24 + uLayer * 0.07, 0.62 + uLayer * 0.05, billow + (wisp - 0.5) * 0.2);
    float alpha = body * shore * (0.78 - uLayer * 0.16) * smoothstep(0.0, 0.5, uSea);
    alpha *= 1.0 - smoothstep(uFog.x, uFog.y, distance(vWorld, cameraPosition));
    vec2 edge = abs(vWorld.xz) / uHalf;
    alpha *= 1.0 - smoothstep(0.65, 0.98, pow(pow(edge.x, 4.0) + pow(edge.y, 4.0), 0.25));
    gl_FragColor = vec4(color, alpha);
  }
`;

/** La nappe monte du fond des vallées jusqu'à cette altitude, en mètres. */
const SEA_FLOOR_M = 1450;
const SEA_TOP_M = 2200;

/** Hauteurs du relief en image, de 0 (point bas) à 1 (point haut). */
function groundTexture({ cols, rows, heights, min, max }: Relief) {
  const data = Uint8Array.from(heights, (height) => Math.round(((height - min) / (max - min)) * 255));
  const texture = new DataTexture(data, cols, rows, RedFormat, UnsignedByteType);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const STAR_VERTEX = /* glsl */ `
  attribute float seed;
  uniform float uTime, uScale;
  varying float vAlpha;
  void main() {
    vAlpha = (0.18 + 0.82 * seed * seed) * (0.75 + 0.25 * sin(uTime * (0.6 + seed) + seed * 40.0));
    gl_PointSize = (0.8 + 1.5 * seed) * uScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const POINT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(uColor, vAlpha * uOpacity * smoothstep(0.5, 0.1, d));
  }
`;

function points(count: number, place: (i: number) => [number, number, number], material: ShaderMaterial) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions.set(place(i), i * 3);
    seeds[i] = random(i + 7);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("seed", new BufferAttribute(seeds, 1));
  const cloud = new Points(geometry, material);
  cloud.frustumCulled = false;
  return cloud;
}

/** Disque lumineux ou anneau, dessiné une fois sur une toile. */
function sprite(color: string, ring: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  if (ring) {
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.arc(64, 64, 58, 0, Math.PI * 2);
    context.stroke();
  } else {
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.1, color);
    gradient.addColorStop(0.4, `${color}40`);
    gradient.addColorStop(1, `${color}00`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new Sprite(new SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending }));
}

type Track = ReturnType<typeof cameraTrack>;

/** Pose la caméra pour une vue, sur une toile de `width` × `height` pixels. */
export function frameCamera(
  camera: PerspectiveCamera, track: Track,
  { stop, turn, tilt, width, height, shift }: { stop: Stop; turn: number; tilt: number; width: number; height: number; shift: number },
) {
  const aspect = width / height;
  const along = clamp01(stop.along);
  const { target: aim, distance, position } = stopCamera(stop, track(along), aspect, turn, tilt);
  camera.fov = verticalFov(aspect);
  camera.aspect = aspect;
  camera.position.set(...position);
  camera.lookAt(...aim);
  // Grand écran : la scène s'écarte du texte. Écran en hauteur : elle remonte au-dessus des boutons, sauf
  // en haut de page où le massif se montre sous l'accroche.
  const lift = 0.2 - 0.24 * Math.max(0, 1 - along / 0.2);
  const y = (aspect < 0.85 ? height * lift : 0) - shift * openingShare(along);
  camera.setViewOffset(width, height, aspect > 1.1 ? -width * stop.shift : 0, y, width, height);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return { aim, distance };
}

/** Distances (en km) où le relief commence et finit de se fondre dans le ciel. */
const fogFor = (distance: number): [number, number] => [distance * 1.05, distance * 2.3 + 6];

/** La crête que `camera` voit entre les abscisses `x0` et `x1` d'une toile de `width` × `height` pixels. */
export function ridgeOf(camera: PerspectiveCamera, relief: Relief, distance: number, width: number, height: number, x0: number, x1: number): Ridge {
  const point = new Vector3();
  const azimuth = (x: number, y: number) => {
    point.set((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(camera).sub(camera.position);
    return Math.atan2(point.x, point.z);
  };
  const middle = azimuth(width / 2, height / 2);
  const around = (angle: number) => Math.atan2(Math.sin(angle - middle), Math.cos(angle - middle));
  // Caméra penchée : une colonne de l'écran ne suit pas une seule direction, on prend large.
  const corners = [azimuth(x0, 0), azimuth(x0, height), azimuth(x1, 0), azimuth(x1, height)].map(around);
  const [low, high] = [Math.min(...corners), Math.max(...corners)];
  const count = Math.round(Math.min(100, Math.max(48, (x1 - x0) / 9)));
  const azimuths = Array.from({ length: count }, (_, i) => middle + low + ((high - low) * i) / (count - 1));
  const slopes = skyline(relief, camera.position.toArray(), azimuths, EXAGGERATION, fogFor(distance));
  return azimuths
    .map((angle, i): [number, number] => {
      // Sans relief dans cette direction, rien n'est caché : la crête passe sous la toile. Son abscisse se prend à
      // l'horizontale, car une direction plongeante sortirait du champ et se rabattrait n'importe où.
      const none = slopes[i] === -Infinity;
      point.set(Math.sin(angle), none ? 0 : slopes[i], Math.cos(angle)).add(camera.position).project(camera);
      return [((point.x + 1) / 2) * width, none ? height * 2 : ((1 - point.y) / 2) * height];
    })
    .sort((a, b) => a[0] - b[0]);
}

export function createMountainScene(canvas: HTMLCanvasElement, relief: Relief, colors: SceneColors): MountainScene {
  // L'anticrénelage se fait dans la cible de rendu du « bloom ».
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setClearColor(new Color(colors.void), 1);
  // Dessin par le processeur : image moins fine, sans halo ni lissage, pour que la page reste réactive.
  const context = renderer.getContext();
  const named = context.getExtension("WEBGL_debug_renderer_info");
  const light = isSoftwareRenderer(String(context.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : context.RENDERER)));
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 220);
  const size = { width: 1, height: 1, ratio: 1 };

  const heightMap = groundTexture(relief);
  const terrain = new ShaderMaterial({
    vertexShader: TERRAIN_VERTEX,
    fragmentShader: TERRAIN_FRAGMENT,
    uniforms: {
      uRock: { value: new Color(colors.rock) }, uMoon: { value: new Color(colors.moon) }, uSnow: { value: new Color(colors.snow) },
      uRim: { value: new Color(colors.rim) }, uContour: { value: new Color(colors.contour) }, uRed: { value: new Color(colors.thread) },
      uHead: { value: new Vector3(0, -50, 0) }, uCursor: { value: new Vector3(0, -50, 0) }, uCursorPower: { value: 0 },
      uHalf: { value: new Vector2(relief.width / 2, relief.depth / 2) }, uFog: { value: new Vector2(20, 55) },
      uDim: { value: 0 }, uFlash: { value: 0 }, uFlashColor: { value: new Color(colors.flash) }, uFlashAt: { value: new Vector3(0, -50, 0) },
      uSun: { value: 0 }, uSunColor: { value: new Color(colors.dawnLight) }, uSunDir: { value: new Vector3(0, 0.2, -1).normalize() },
      uShadows: { value: light ? 0 : 1 }, uRange: { value: ((relief.max - relief.min) / 1000) * EXAGGERATION }, uGround: { value: heightMap },
    },
  });
  const ground = new Mesh(terrainGeometry(relief), terrain);

  const route = drapedRoute(relief, bakedTrail(relief), THREAD_LIFT, EXAGGERATION);
  const curve = new CatmullRomCurve3(route.map(({ position }) => new Vector3(...position)), false, "centripetal");
  curve.arcLengthDivisions = route.length;
  const segments = Math.min(4000, route.length * 2);
  const track = cameraTrack(route);
  const shared = { uColor: { value: new Color(colors.thread) }, uDrawn: { value: 0 } };
  const core = new ShaderMaterial({ vertexShader: THREAD_VERTEX, fragmentShader: CORE_FRAGMENT, uniforms: { ...shared, uGrow: { value: 0 } } });
  const glow = new ShaderMaterial({
    vertexShader: THREAD_VERTEX, fragmentShader: GLOW_FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { ...shared, uGrow: { value: 0 } },
  });
  const coreMesh = new Mesh(new TubeGeometry(curve, segments, THREAD.core, 6), core);
  const glowMesh = new Mesh(new TubeGeometry(curve, segments, THREAD.glow, 10), glow);

  // Le point rouge : une perle incandescente, son halo et une onde qui s'en échappe.
  const bead = new Mesh(new SphereGeometry(1, 20, 12), new MeshBasicMaterial({ color: new Color(1, 0.72, 0.68).multiplyScalar(4) }));
  const halo = sprite(colors.thread, false);
  const ping = sprite(colors.thread, true);

  const pointMaterial = (vertexShader: string, opacity: number) =>
    new ShaderMaterial({
      vertexShader, fragmentShader: POINT_FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uCenter: { value: new Vector3() }, uColor: { value: new Color(colors.dust) }, uOpacity: { value: opacity } },
    });
  const dustMaterial = pointMaterial(DUST_VERTEX, 0.38);
  dustMaterial.uniforms.uFall = { value: 0 };
  const starMaterial = pointMaterial(STAR_VERTEX, 0.75);
  const dust = points(900, (i) => [(random(i) - 0.5) * 18, random(i + 1000) * 8 + 1, (random(i + 2000) - 0.5) * 18], dustMaterial);
  const stars = points(1100, (i) => {
    const around = random(i + 11) * Math.PI * 2;
    const up = 0.03 + random(i + 5000) ** 1.6 * 1.2;
    return [Math.cos(up) * Math.sin(around) * 110, Math.sin(up) * 110 - 6, Math.cos(up) * Math.cos(around) * 110];
  }, starMaterial);

  // Pluie : deux sommets par goutte, le pied du trait (`tip`) suit la tête.
  const drops = light ? 300 : 1400;
  const rainPositions = new Float32Array(drops * 6);
  const rainSeeds = new Float32Array(drops * 2);
  const rainTips = new Float32Array(drops * 2);
  for (let i = 0; i < drops; i += 1) {
    const at = [(random(i + 9000) - 0.5) * 18, random(i + 9500) * 8, (random(i + 9900) - 0.5) * 18];
    rainPositions.set([...at, ...at], i * 6);
    rainSeeds.set([random(i + 9300), random(i + 9300)], i * 2);
    rainTips.set([0, 1], i * 2);
  }
  const rainGeometry = new BufferGeometry();
  rainGeometry.setAttribute("position", new BufferAttribute(rainPositions, 3));
  rainGeometry.setAttribute("seed", new BufferAttribute(rainSeeds, 1));
  rainGeometry.setAttribute("tip", new BufferAttribute(rainTips, 1));
  const rainMaterial = new ShaderMaterial({
    vertexShader: RAIN_VERTEX, fragmentShader: RAIN_FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uCenter: { value: new Vector3() }, uColor: { value: new Color(colors.rain) }, uOpacity: { value: 0 } },
  });
  const rain = new LineSegments(rainGeometry, rainMaterial);
  rain.frustumCulled = false;

  // Voûte des nuages, sauf sans carte graphique : son bruit coûte cher au processeur.
  const cloudMaterial = new ShaderMaterial({
    vertexShader: CLOUD_VERTEX, fragmentShader: CLOUD_FRAGMENT, transparent: true, depthWrite: false, side: BackSide,
    uniforms: {
      uTime: { value: 0 }, uClouds: { value: 0 }, uFlash: { value: 0 }, uColor: { value: new Color(colors.cloud) },
      uLit: { value: new Color(colors.cloudLit) }, uFlashColor: { value: new Color(colors.flash) }, uFlashDir: { value: new Vector3(0, 1, 0) },
    },
  });
  const sky = new Mesh(new SphereGeometry(100, 48, 24), cloudMaterial);
  sky.frustumCulled = false;
  sky.visible = !light;

  // Soleil et mer de nuages.
  const sunMaterial = new ShaderMaterial({
    vertexShader: CLOUD_VERTEX, fragmentShader: SUN_FRAGMENT, transparent: true, depthWrite: false, side: BackSide, blending: AdditiveBlending,
    uniforms: {
      uSun: { value: 0 }, uWarm: { value: 1 }, uHorizon: { value: new Color(colors.dawnHorizon) }, uHigh: { value: new Color(colors.dawnSky) },
      uDay: { value: new Color(colors.day) }, uDisc: { value: new Color(colors.sun) }, uNoon: { value: new Color(colors.noon) },
      uSunDir: { value: new Vector3(0, 0.1, -1).normalize() },
    },
  });
  // Le relief lit le même ciel que la voûte pour s'y fondre.
  Object.assign(terrain.uniforms, {
    uHorizon: sunMaterial.uniforms.uHorizon, uHigh: sunMaterial.uniforms.uHigh, uDay: sunMaterial.uniforms.uDay,
    uDisc: sunMaterial.uniforms.uDisc, uNoon: sunMaterial.uniforms.uNoon,
    uSkySun: sunMaterial.uniforms.uSun, uSkyWarm: sunMaterial.uniforms.uWarm, uSkyDir: sunMaterial.uniforms.uSunDir,
  });
  const sunSky = new Mesh(new SphereGeometry(105, 48, 24), sunMaterial);
  sunSky.frustumCulled = false;
  const seaGeometry = new PlaneGeometry(relief.width, relief.depth).rotateX(-Math.PI / 2);
  const seaShared = {
    uTime: { value: 0 }, uSea: { value: 0 }, uSun: { value: 0 }, uWarm: { value: 1 }, uRange: { value: ((relief.max - relief.min) / 1000) * EXAGGERATION },
    uGround: { value: heightMap }, uSize: { value: new Vector2(relief.width, relief.depth) },
    uShade: { value: new Color(colors.sea) }, uLit: { value: new Color(colors.seaLit) }, uNoon: { value: new Color(colors.noon) },
    uSunDir: { value: new Vector3(0, 0.3, -1).normalize() }, uHalf: terrain.uniforms.uHalf, uFog: terrain.uniforms.uFog,
  };
  const seaLayers = [0, 1, 2].map((layer) => {
    const material = new ShaderMaterial({ vertexShader: SEA_VERTEX, fragmentShader: SEA_FRAGMENT, transparent: true, depthWrite: false, uniforms: { ...seaShared, uLayer: { value: layer } } });
    const mesh = new Mesh(seaGeometry, material);
    mesh.renderOrder = layer;
    return mesh;
  });
  const sunDir = new Vector3();
  const right = new Vector3();

  // Éclair : un tronc éclatant et des branches plus pâles ; des valeurs au-dessus de 1 pour que le halo les étale.
  const boltMaterial = new LineBasicMaterial({ color: new Color(colors.flash).multiplyScalar(5), transparent: true, depthWrite: false, blending: AdditiveBlending });
  const branchMaterial = new LineBasicMaterial({ color: new Color(colors.flash).multiplyScalar(2.2), transparent: true, depthWrite: false, blending: AdditiveBlending });
  const bolt = new LineSegments(new BufferGeometry(), boltMaterial);
  const branches = new LineSegments(new BufferGeometry(), branchMaterial);
  for (const line of [bolt, branches]) {
    line.frustumCulled = false;
    line.visible = false;
  }
  const dawnLight = new Color(colors.dawnLight);
  const flashAtGround = new Vector3(0, -50, 0);
  const flashDir = new Vector3(0, 1, 0);
  const forward = new Vector3();
  const side = new Vector3();
  let boltSeed = -1;
  let fallen = 0;
  let lastTime = 0;

  /** Pose un nouvel éclair au loin, derrière la cible, sur le ciel : jamais devant le texte du premier plan. */
  function placeBolt(seed: number) {
    const pick = (n: number) => {
      const value = Math.sin((seed + n) * 12.9898) * 43758.5453;
      return value - Math.floor(value);
    };
    forward.copy(look).sub(camera.position).setY(0).normalize();
    side.set(-forward.z, 0, forward.x);
    const foot = look.clone().addScaledVector(forward, 6 + pick(1) * 9).addScaledVector(side, (pick(2) - 0.5) * 16);
    const hit = groundHit(relief, [foot.x, 20, foot.z], [0, -1, 0], EXAGGERATION);
    foot.y = hit ? hit[1] : 0;
    const top: [number, number, number] = [foot.x + (pick(3) - 0.5) * 3, foot.y + 11, foot.z + (pick(4) - 0.5) * 3];
    const segments = boltPath(seed, top, [foot.x, foot.y, foot.z]);
    for (const [line, wide] of [[bolt, true], [branches, false]] as const) {
      const own = segments.filter((segment) => (segment.width === 1) === wide);
      const positions = new Float32Array(own.length * 6);
      own.forEach((segment, i) => positions.set([...segment.a, ...segment.b], i * 6));
      line.geometry.dispose();
      line.geometry = new BufferGeometry();
      line.geometry.setAttribute("position", new BufferAttribute(positions, 3));
    }
    flashAtGround.copy(foot);
    flashDir.set(top[0], top[1] * 0.6, top[2]).sub(camera.position).normalize();
  }

  scene.add(stars, sunSky, sky, ground, ...seaLayers, coreMesh, glowMesh, dust, rain, bolt, branches, ping, halo, bead);

  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: light ? 0 : 4 });
  const composer = new EffectComposer(renderer, target);
  // Seuil au-dessus de 0,9 : seul le fil rayonne, le relief reste net.
  const bloom = light ? [] : [new UnrealBloomPass(new Vector2(1, 1), 0.95, 0.55, 0.9)];
  const passes = [new RenderPass(scene, camera), ...bloom, new OutputPass()];
  for (const pass of passes) composer.addPass(pass);

  const head = new Vector3();
  const look = new Vector3();
  const ray = new Vector3();
  const cursor = new Vector3(0, -50, 0);
  let cursorPower = 0;
  const screen = { x: 0.5, y: 0.5 };
  let shift = 0;
  let seen = 10;
  const opening = new PerspectiveCamera(34, 1, 0.1, 220);

  return {
    resize(width, height, pixelRatio) {
      size.width = Math.max(1, width);
      size.height = Math.max(1, height);
      size.ratio = light ? 0.6 : Math.min(pixelRatio, size.width < 800 ? 1.5 : 1.75);
      renderer.setPixelRatio(size.ratio);
      renderer.setSize(size.width, size.height, false);
      composer.setPixelRatio(size.ratio);
      composer.setSize(size.width, size.height);
      dustMaterial.uniforms.uScale.value = starMaterial.uniforms.uScale.value = size.ratio;
    },
    render({ stop, turn, tilt, pointer, time, animate }) {
      const { width, height } = size;
      const aspect = width / height;
      const along = clamp01(stop.along);
      curve.getPointAt(along, head);
      const { aim, distance } = frameCamera(camera, track, { stop, turn, tilt, width, height, shift });
      look.set(...aim);
      seen = distance;

      const u = terrain.uniforms;
      u.uFog.value.set(...fogFor(distance));
      u.uHead.value.copy(head);
      if (pointer) {
        ray.set(pointer.x, -pointer.y, 0.5).unproject(camera).sub(camera.position);
        const hit = groundHit(relief, [camera.position.x, camera.position.y, camera.position.z], [ray.x, ray.y, ray.z], EXAGGERATION);
        if (hit) cursor.lerp(ray.set(...hit), cursorPower < 0.05 ? 1 : 0.18);
        cursorPower += ((hit ? 1 : 0) - cursorPower) * 0.12;
      } else cursorPower *= 0.9;
      u.uCursor.value.copy(cursor);
      u.uCursorPower.value = cursorPower;

      // Largeur à peu près constante à l'écran, que la caméra soit près ou loin.
      const scale = Math.min(2.2, Math.max(0.7, camera.position.distanceTo(head) / 13));
      core.uniforms.uGrow.value = THREAD.core * (scale - 1);
      glow.uniforms.uGrow.value = THREAD.glow * (scale - 1);
      shared.uDrawn.value = along;
      const beat = animate ? Math.sin(time * 3.4) : 0;
      bead.position.copy(camera.position).sub(head).setLength(THREAD.ahead).add(head);
      bead.scale.setScalar(0.052 * scale * (1 + 0.18 * beat));
      halo.position.copy(head);
      halo.scale.setScalar(0.95 * scale * (1 + 0.12 * beat));
      const wave = (time % 1.9) / 1.9;
      ping.position.copy(head);
      ping.scale.setScalar(scale * (0.3 + wave * 1.5));
      ping.material.opacity = animate ? (1 - wave) * 0.55 : 0;

      dustMaterial.uniforms.uTime.value = starMaterial.uniforms.uTime.value = animate ? time : 0;
      dustMaterial.uniforms.uCenter.value.copy(look);
      stars.position.set(camera.position.x, 0, camera.position.z);

      // Météo illustrative : réduite au ciel calme quand le mouvement est coupé.
      const weather = animate ? weatherAt(time) : CALM;
      const step = Math.min(0.1, Math.max(0, time - lastTime));
      lastTime = time;
      fallen += step * weather.snow * 0.9;
      dustMaterial.uniforms.uFall.value = fallen;
      dustMaterial.uniforms.uOpacity.value = 0.38 + 0.42 * weather.snow;
      starMaterial.uniforms.uOpacity.value = 0.75 * weather.stars;
      rainMaterial.uniforms.uTime.value = time;
      rainMaterial.uniforms.uCenter.value.copy(look);
      rainMaterial.uniforms.uOpacity.value = 0.32 * weather.rain;
      rain.visible = weather.rain > 0.01;
      sky.position.copy(camera.position);
      cloudMaterial.uniforms.uTime.value = animate ? time : 0;
      cloudMaterial.uniforms.uClouds.value = weather.clouds;

      const strike = animate && weather.storm > 0.6 ? strikeAt(time) : null;
      if (strike && strike.seed !== boltSeed) {
        boltSeed = strike.seed;
        placeBolt(strike.seed);
      }
      const flash = strike ? flashAt(time) : 0;
      const shown = strike ? Math.min(1, flash * 1.3 + (strike.age < 0.3 ? 0.2 : 0)) : 0;
      bolt.visible = branches.visible = shown > 0.01;
      boltMaterial.opacity = shown;
      branchMaterial.opacity = shown * 0.8;
      cloudMaterial.uniforms.uFlash.value = flash;
      cloudMaterial.uniforms.uFlashDir.value.copy(flashDir);
      u.uFlash.value = flash;
      u.uFlashAt.value.copy(flashAtGround);
      u.uDim.value = weather.clouds;
      // Le soleil suit un arc : il sort de derrière les crêtes, culmine, puis redescend, sans passer sur les textes.
      // Grand écran : à droite du titre. Écran étroit : le titre prend la largeur, l'arc se serre dans la marge de droite.
      const [east, west, base, rise] = aspect > 1.1 ? [0.5, 0.95, 0.3, 0.52] : [0.76, 0.98, 0.22, 0.46];
      // Au défilement, la caméra descend dans le massif : le soleil s'enfonce derrière les crêtes (la voûte est cachée par le relief).
      const sunHeight = weather.sunHeight - 1.15 * sunDip(along);
      sunDir.set(east + (west - east) * weather.sunAlong, base + rise * sunHeight, 0.5).unproject(camera).sub(camera.position).normalize();
      const warm = 1 - clamp01((sunHeight - 0.2) / 0.65);
      // Sa lumière tourne avec lui : d'abord les versants de gauche, enfin ceux de droite.
      right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
      forward.copy(look).sub(camera.position).setY(0).normalize();
      u.uSunDir.value.copy(right).multiplyScalar((weather.sunAlong - 0.5) * 2.4).addScaledVector(forward, 0.45).setY(0.16 + 0.42 * Math.max(0, sunHeight)).normalize();
      u.uSun.value = weather.sun * (0.55 + 0.45 * warm);
      u.uSunColor.value.set(colors.noon).lerp(dawnLight, warm);
      sunSky.visible = weather.sun > 0.005;
      sunSky.position.copy(camera.position);
      sunMaterial.uniforms.uSun.value = weather.sun;
      sunMaterial.uniforms.uWarm.value = warm;
      sunMaterial.uniforms.uSunDir.value.copy(sunDir);
      // Comme la voûte, la mer de nuages est retirée sans carte graphique : son bruit coûte cher au processeur.
      seaShared.uTime.value = animate ? time : 0;
      seaShared.uSea.value = weather.sea;
      seaShared.uSun.value = weather.sun;
      seaShared.uWarm.value = warm;
      seaShared.uSunDir.value.copy(u.uSunDir.value);
      const level = SEA_FLOOR_M + (SEA_TOP_M - SEA_FLOOR_M) * weather.sea;
      seaLayers.forEach((mesh, layer) => {
        mesh.visible = !light && weather.sea > 0.005;
        mesh.position.y = ((level + layer * 90 - relief.min) / 1000) * EXAGGERATION;
      });
      composer.render();

      ray.copy(head).project(camera);
      screen.x = (ray.x + 1) / 2;
      screen.y = (1 - ray.y) / 2;
    },
    dot: () => ({ ...screen }),
    ridge: (x0, x1) => ridgeOf(camera, relief, seen, size.width, size.height, x0, x1),
    openingRidge(stop, x0, x1) {
      const { distance } = frameCamera(opening, track, { stop, turn: 0, tilt: 0, ...size, shift: 0 });
      return ridgeOf(opening, relief, distance, size.width, size.height, x0, x1);
    },
    shiftOpening(pixels) {
      shift = pixels;
    },
    light,
    dispose() {
      for (const object of [ground, coreMesh, glowMesh, bead, dust, stars, rain, sky, bolt, branches, sunSky]) object.geometry.dispose();
      for (const material of [terrain, core, glow, dustMaterial, starMaterial, bead.material, rainMaterial, cloudMaterial, boltMaterial, branchMaterial, sunMaterial, ...seaLayers.map((mesh) => mesh.material)]) material.dispose();
      seaGeometry.dispose();
      heightMap.dispose();
      for (const { material } of [halo, ping]) {
        material.map?.dispose();
        material.dispose();
      }
      for (const pass of passes) pass.dispose();
      composer.dispose();
      target.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
