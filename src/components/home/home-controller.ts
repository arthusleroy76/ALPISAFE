/**
 * Relie la page d'accueil à la scène : le défilement natif (jamais détourné) pilote la caméra et le fil,
 * les gestes tournent le relief, et le rendu s'arrête dès qu'il ne se voit plus.
 */
import { clampTurn } from "@/domain/home/camera";
import { decodeRelief, type ReliefData } from "@/domain/home/relief";
import { buildThreadPath, flightProgress, pageThreadLength, pointAtLength, readingLine, sceneThread, type Point, type ThreadPath } from "@/domain/home/thread";
import { createFrameQueue } from "./frame-queue";
import type { MountainScene } from "./mountain-scene";
import type { SceneColors } from "./scene-colors";

export type HomeStatus = "pending" | "loading" | "ready" | "static" | "fallback";
export type HomeController = { turnBy: (degrees: number) => void; setColors: (colors: SceneColors) => void; dispose: () => void };

/** Largeur à partir de laquelle les étapes alternent de part et d'autre du fil (voir `accueil.css`). */
const WIDE = 800;
const EMPTY: ThreadPath = { d: "", length: 0, points: [] };

function supportsWebgl2() {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(context);
}

export function mountHome(root: HTMLElement, options: { colors: SceneColors; onStatus: (status: HomeStatus) => void }): HomeController {
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const hero = find<HTMLElement>(".hero");
  const stage = find<HTMLElement>(".hero-stage");
  const host = find<HTMLElement>(".scene-3d");
  const svg = find<SVGSVGElement>(".fil");
  const strokes = [...svg.querySelectorAll("path")];
  const head = find<SVGCircleElement>(".fil-tete");
  const stillThread = find<SVGPathElement>(".hero-thread .fil-coeur");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const listeners = new AbortController();
  const queue = createFrameQueue({ request: (run) => requestAnimationFrame(run), cancel: (id) => cancelAnimationFrame(id) });

  let status: HomeStatus = "pending";
  let colors = options.colors;
  let scene: MountainScene | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let path = EMPTY;
  let disposed = false;
  let onScreen = true;
  let loop = 0;
  let lastTick = 0;
  let lastDraw = 0;
  let drag: { id: number; x: number; y: number; turn: number } | null = null;
  /** Le fil de page a pris le relais : la tête sur le relief s'efface. */
  let handedOver = false;
  const goal = { progress: 0, turn: 0, parallax: 0, tilt: 0 };
  const now = { ...goal };

  function setStatus(next: HomeStatus) {
    status = next;
    root.dataset.scene = next;
    options.onStatus(next);
  }

  const still = () => status === "static" || status === "fallback";

  function draw(time: number) {
    const fixed = status === "static";
    scene?.render({
      progress: fixed ? 0 : now.progress,
      turn: fixed ? 0 : now.turn + now.parallax,
      tilt: fixed ? 0 : now.tilt,
      drawn: fixed ? 1 : sceneThread(now.progress),
      time: time / 1000,
      head: !fixed && !handedOver,
    });
  }

  function tick(time: number) {
    loop = 0;
    const ease = 1 - Math.exp(-Math.min(100, time - lastTick) / 110);
    lastTick = time;
    let moving = false;
    for (const key of Object.keys(goal) as Array<keyof typeof goal>) {
      const gap = goal[key] - now[key];
      if (Math.abs(gap) < 0.0005) now[key] = goal[key];
      else {
        now[key] += gap * ease;
        moving = true;
      }
    }
    // Au repos, trente images par seconde suffisent à faire battre la tête du fil.
    if (moving || time - lastDraw >= 32) {
      draw(time);
      lastDraw = time;
    }
    syncLoop();
  }

  function syncLoop() {
    const active = !disposed && scene !== null && status === "ready" && onScreen && document.visibilityState !== "hidden";
    root.dataset.rendering = active ? "active" : "paused";
    if (active && !loop) loop = requestAnimationFrame(tick);
    if (!active && loop) {
      cancelAnimationFrame(loop);
      loop = 0;
    }
  }

  /** Étapes du fil le long de la page : à côté de chaque carte, ou dans la marge sur téléphone. */
  function layoutThread() {
    const box = root.getBoundingClientRect();
    const width = root.clientWidth;
    svg.setAttribute("viewBox", `0 0 ${width} ${root.offsetHeight}`);
    // Sans scène, le fil de page reprend au bout du fil fixe des courbes de niveau.
    const matrix = stillThread.getScreenCTM()!;
    const tail = stillThread.getPointAtLength(stillThread.getTotalLength()).matrixTransform(matrix);
    let start: Point = { x: tail.x - box.left, y: tail.y - box.top };
    if (scene) {
      const fixed = status === "static";
      const end = scene.threadEnd(fixed ? 0 : 1);
      const stageTop = fixed ? 0 : hero.offsetHeight - stage.offsetHeight;
      start = { x: Math.min(width - 20, Math.max(20, end.x)), y: Math.min(hero.offsetHeight - 40, stageTop + end.y) };
    }
    const stops = [...root.querySelectorAll<HTMLElement>("[data-fil-etape]")].map((step, i) => {
      const rect = step.getBoundingClientRect();
      const left = rect.left - box.left;
      const top = rect.top - box.top;
      if (width < WIDE) return { x: i % 2 ? 26 : 14, y: top + 48 };
      const onLeft = left + rect.width / 2 < width / 2;
      return { x: onLeft ? left + rect.width + 40 : left - 40, y: top + Math.min(rect.height / 2, 110) };
    });
    path = buildThreadPath([start, ...stops]);
    for (const stroke of strokes) {
      stroke.setAttribute("d", path.d);
      stroke.setAttribute("pathLength", String(path.length));
    }
    if (path.length) root.dataset.fil = "trace";
    else delete root.dataset.fil;
  }

  /** Tout ce qui dépend du défilement. */
  function follow() {
    const heroTop = hero.getBoundingClientRect().top + window.scrollY;
    goal.progress = still() ? 0 : flightProgress({ scrollY: window.scrollY, heroTop, heroHeight: hero.offsetHeight, stageHeight: stage.offsetHeight });
    root.dataset.progress = goal.progress.toFixed(2);

    let drawn = path.length;
    if (!still()) {
      const line = readingLine({ scrollY: window.scrollY, viewport: window.innerHeight, documentHeight: document.documentElement.scrollHeight });
      drawn = pageThreadLength(path, goal.progress, line - (root.getBoundingClientRect().top + window.scrollY));
    }
    const visible = drawn > 0.5;
    handedOver = visible;
    for (const stroke of strokes) {
      stroke.style.strokeDasharray = `${drawn} ${path.length + 20}`;
      stroke.style.visibility = visible ? "visible" : "hidden";
    }
    const tip = pointAtLength(path, drawn);
    head.setAttribute("cx", String(tip.x));
    head.setAttribute("cy", String(tip.y));
    head.style.visibility = visible && !still() ? "visible" : "hidden";
    svg.dataset.drawn = (path.length ? drawn / path.length : 0).toFixed(2);
  }

  function measure() {
    scene?.resize(stage.clientWidth, stage.clientHeight, window.devicePixelRatio);
    layoutThread();
    follow();
    // Redimensionner efface la toile : on redessine tout de suite si elle se voit ou si elle est fixe.
    if (status === "static" || (status === "ready" && onScreen)) draw(performance.now());
    syncLoop();
  }

  function removeScene() {
    canvas?.removeEventListener("webglcontextlost", fallBack);
    scene?.dispose();
    canvas?.remove();
    scene = null;
    canvas = null;
  }

  function fallBack() {
    removeScene();
    setStatus("fallback");
    measure();
  }

  function applyMotion() {
    if (!scene) return;
    if (reduced.matches) {
      Object.assign(goal, { progress: 0, turn: 0, parallax: 0, tilt: 0 });
      Object.assign(now, goal);
      root.dataset.turn = "0";
    }
    setStatus(reduced.matches ? "static" : "ready");
    measure();
  }

  async function start() {
    if (!supportsWebgl2()) return fallBack();
    if (!reduced.matches) setStatus("loading");
    measure();
    try {
      const [{ createMountainScene }, data] = await Promise.all([import("./mountain-scene"), import("@/design/relief-ecrins.json")]);
      if (disposed) return;
      canvas = document.createElement("canvas");
      host.append(canvas);
      scene = createMountainScene(canvas, decodeRelief(data.default as ReliefData), colors);
      canvas.addEventListener("webglcontextlost", fallBack);
      // Arrivée en cours de page : la caméra part directement du bon endroit.
      follow();
      Object.assign(now, goal);
      applyMotion();
    } catch (error) {
      console.warn("Relief 3D indisponible", error);
      if (!disposed) fallBack();
    }
  }

  function turnTo(degrees: number) {
    goal.turn = clampTurn(degrees);
    root.dataset.turn = String(Math.round(goal.turn));
  }

  function endDrag() {
    drag = null;
    delete hero.dataset.drag;
  }

  const on = { signal: listeners.signal };
  window.addEventListener("scroll", () => queue.add(follow), { ...on, passive: true });
  window.addEventListener("resize", () => queue.add(measure), on);
  document.addEventListener("visibilitychange", syncLoop, on);
  reduced.addEventListener("change", applyMotion, on);

  hero.addEventListener("pointerdown", (event) => {
    if (status !== "ready" || event.button !== 0) return;
    const target = event.target as Element;
    if (target.closest("a, button")) return;
    if (event.pointerType === "mouse") {
      // À la souris, le texte reste sélectionnable : on ne saisit que le relief.
      if (target.closest(".entry, h1, h2, p")) return;
      event.preventDefault();
      hero.setPointerCapture(event.pointerId);
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, turn: goal.turn };
  }, on);
  hero.addEventListener("pointermove", (event) => {
    if (drag?.id === event.pointerId) {
      const dx = event.clientX - drag.x;
      if (Math.abs(dx) > 4 && Math.abs(dx) > Math.abs(event.clientY - drag.y)) {
        hero.dataset.drag = "oui";
        turnTo(drag.turn + dx * 0.2);
      }
    } else if (event.pointerType === "mouse" && status === "ready") {
      // Léger parallaxe : le relief répond à la souris sans bouger de place.
      goal.parallax = (event.clientX / window.innerWidth - 0.5) * -5;
      goal.tilt = (event.clientY / window.innerHeight - 0.5) * 2.5;
    }
  }, on);
  hero.addEventListener("pointerup", endDrag, on);
  hero.addEventListener("pointercancel", endDrag, on);
  hero.addEventListener("pointerleave", () => Object.assign(goal, { parallax: 0, tilt: 0 }), on);

  const sight = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; syncLoop(); });
  sight.observe(stage);
  const sizes = new ResizeObserver(() => queue.add(measure));
  sizes.observe(root);
  sizes.observe(stage);

  root.dataset.turn = "0";
  void start();

  return {
    turnBy: (degrees) => turnTo(goal.turn + degrees),
    setColors(next) {
      colors = next;
      scene?.setColors(next);
      if (status === "static") draw(performance.now());
    },
    dispose() {
      disposed = true;
      listeners.abort();
      sight.disconnect();
      sizes.disconnect();
      cancelAnimationFrame(loop);
      loop = 0;
      queue.clear();
      removeScene();
      root.dataset.scene = "pending";
      delete root.dataset.fil;
      delete root.dataset.rendering;
    },
  };
}
