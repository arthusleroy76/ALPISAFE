/**
 * Relie la page d'accueil à la scène 3D : le défilement natif (jamais détourné) avance le point rouge et la
 * caméra, la souris éclaire le relief, les gestes le tournent, et le rendu s'arrête quand l'onglet est masqué.
 */
import { clampTurn } from "@/features/accueil/logique/camera";
import { glide, homeJourney, journeyAt, STILL, stopAnchors, stopAt, type Stop } from "@/features/accueil/logique/journey";
import { decodeRelief, type ReliefData } from "@/features/accueil/logique/relief";
import { createFrameQueue } from "./frame-queue";
import type { MountainScene } from "./mountain-scene";
import { sceneColors } from "./scene-colors";
import { createTitleHorizon } from "./title-horizon";

type Status = "pending" | "loading" | "ready" | "static" | "fallback";

function supportsWebgl2() {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(context);
}

export function mountHome(root: HTMLElement): () => void {
  const host = root.querySelector<HTMLElement>(".scene-3d")!;
  const title = createTitleHorizon(root);
  let rising = false;
  const sections = [...root.querySelectorAll<HTMLElement>("[data-etage]")];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const listeners = new AbortController();
  const queue = createFrameQueue({ request: (run) => requestAnimationFrame(run), cancel: (id) => cancelAnimationFrame(id) });

  let status: Status = "pending";
  let scene: MountainScene | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let disposed = false;
  let loop = 0;
  let lastTick = 0;
  let lastDraw = 0;
  let anchors = sections.map(() => 0);
  const journey = homeJourney(sections.length);
  let goal: Stop = journey[0];
  const now: Stop = { ...goal };
  const hand = { turn: 0, parallax: 0, tilt: 0 };
  const eased = { ...hand };
  const speeds = new Map<string, number>();
  let pointer: { x: number; y: number } | null = null;
  let drag: { id: number; x: number; y: number; turn: number } | null = null;

  const setStatus = (next: Status) => {
    status = next;
    root.dataset.scene = next;
  };

  function draw(time: number) {
    if (!scene) return;
    const still = status === "static";
    const turn = still ? 0 : eased.turn + eased.parallax;
    const tilt = still ? 0 : eased.tilt;
    scene.render({
      stop: still ? STILL : now,
      turn,
      tilt,
      pointer: still ? null : pointer,
      time: time / 1000,
      animate: !still,
    });
    const { x, y } = scene.dot();
    root.dataset.dot = `${x.toFixed(3)},${y.toFixed(3)}`;
    // Le titre suit la crête de l'image qu'on vient de dessiner.
    if (status === "ready") rising = title.draw(scene, now, [...Object.values(now), turn, tilt].map((value) => value.toFixed(4)).join(" "), time);
  }

  /** Fait glisser chaque valeur vers son but, sans à-coup ; dit si elle bouge encore. */
  function approach<K extends string>(current: Record<K, number>, wanted: Record<K, number>, seconds: number) {
    let moving = false;
    for (const key of Object.keys(wanted) as K[]) {
      const [value, speed] = glide(current[key], speeds.get(key) ?? 0, wanted[key], seconds);
      const rest = Math.abs(wanted[key] - value) < 0.0004 && Math.abs(speed) < 0.004;
      current[key] = rest ? wanted[key] : value;
      speeds.set(key, rest ? 0 : speed);
      moving ||= !rest;
    }
    return moving;
  }

  function tick(time: number) {
    loop = 0;
    const seconds = Math.min(100, Math.max(0, time - lastTick)) / 1000;
    lastTick = time;
    const moving = [approach(now, goal, seconds), approach(eased, hand, seconds)].some(Boolean);
    // Au repos, trente images par seconde suffisent à la neige, aux étoiles et à l'onde du point (quatre sans carte graphique).
    if (moving || rising || time - lastDraw >= (scene?.light ? 250 : 32)) {
      draw(time);
      lastDraw = time;
    }
    syncLoop();
  }

  function syncLoop() {
    const active = !disposed && status === "ready" && document.visibilityState !== "hidden";
    root.dataset.rendering = active ? "active" : "paused";
    if (active && !loop) loop = requestAnimationFrame(tick);
    if (!active && loop) {
      cancelAnimationFrame(loop);
      loop = 0;
    }
  }

  /** Tout ce qui dépend du défilement. */
  function follow() {
    const { index, t } = journeyAt(window.scrollY, anchors);
    goal = status === "static" ? STILL : stopAt(journey, index, t);
    root.dataset.progress = goal.along.toFixed(3);
  }

  function measure() {
    scene?.resize(host.clientWidth, host.clientHeight, window.devicePixelRatio);
    // Avant les sections : le titre fixe ne tient plus la hauteur de la sienne, cette mesure la lui rend.
    if (scene && status === "ready") title.measure(scene, journey[0], host.clientHeight);
    const rects = sections.map((section) => ({ top: section.getBoundingClientRect().top + window.scrollY, height: section.offsetHeight }));
    anchors = stopAnchors(rects, window.innerHeight, document.documentElement.scrollHeight);
    follow();
    // Redimensionner efface la toile : on redessine tout de suite.
    if (scene && document.visibilityState !== "hidden") draw(performance.now());
    syncLoop();
  }

  function removeScene() {
    title.clear();
    canvas?.removeEventListener("webglcontextlost", fallBack);
    scene?.dispose();
    canvas?.remove();
    scene = null;
    canvas = null;
  }

  function fallBack() {
    removeScene();
    setStatus("fallback");
    delete root.dataset.dot;
    syncLoop();
  }

  function applyMotion() {
    if (!scene) return;
    if (reduced.matches) {
      Object.assign(hand, { turn: 0, parallax: 0, tilt: 0 });
      Object.assign(eased, hand);
      root.dataset.turn = "0";
    }
    setStatus(reduced.matches ? "static" : "ready");
    if (reduced.matches) {
      title.clear();
      scene.shiftOpening(0);
    }
    // La page a pu défiler sans que la caméra suive (chargement, animations réduites) : elle repart du bon endroit.
    follow();
    Object.assign(now, goal);
    speeds.clear();
    measure();
  }

  async function start() {
    if (!supportsWebgl2()) return fallBack();
    setStatus("loading");
    try {
      const [{ createMountainScene }, data] = await Promise.all([import("./mountain-scene"), import("@/features/accueil/logique/relief-ecrins.json")]);
      if (disposed) return;
      canvas = document.createElement("canvas");
      host.append(canvas);
      scene = createMountainScene(canvas, decodeRelief(data.default as ReliefData), sceneColors());
      canvas.addEventListener("webglcontextlost", fallBack);
      // La place des lettres n'est juste qu'avec la police chargée.
      void document.fonts.ready.then(() => !disposed && queue.add(measure));
      measure();
      applyMotion();
    } catch (error) {
      console.warn("Relief 3D indisponible", error);
      if (!disposed) fallBack();
    }
  }

  function turnTo(degrees: number) {
    hand.turn = clampTurn(degrees);
    root.dataset.turn = String(Math.round(hand.turn));
  }

  function endDrag() {
    drag = null;
    delete root.dataset.drag;
  }

  const on = { signal: listeners.signal };
  window.addEventListener("scroll", () => queue.add(follow), { ...on, passive: true });
  window.addEventListener("resize", () => queue.add(measure), on);
  document.addEventListener("visibilitychange", syncLoop, on);
  reduced.addEventListener("change", applyMotion, on);

  root.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLElement>("[data-tourner]");
    if (button) turnTo(hand.turn + Number(button.dataset.tourner));
    const next = (event.target as Element).closest<HTMLAnchorElement>("[data-defile]");
    const category = next && root.querySelector(next.hash);
    if (!category) return;
    event.preventDefault();
    category.scrollIntoView({ block: "center", behavior: reduced.matches ? "auto" : "smooth" });
    // Le titre, pas son lien : un lien qui prend le focus précharge sa page.
    category.querySelector("h2")?.focus({ preventScroll: true });
  }, on);
  root.addEventListener("pointerdown", (event) => {
    if (status !== "ready" || event.button !== 0) return;
    const target = event.target as Element;
    if (target.closest("a, button")) return;
    if (event.pointerType === "mouse") {
      // À la souris, le texte reste sélectionnable : on ne saisit que le relief.
      if (target.closest("h1, .traduction, .limite, .hero-credit")) return;
      event.preventDefault();
      root.setPointerCapture(event.pointerId);
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, turn: hand.turn };
  }, on);
  root.addEventListener("pointermove", (event) => {
    if (drag?.id === event.pointerId) {
      const dx = event.clientX - drag.x;
      if (Math.abs(dx) > 4 && Math.abs(dx) > Math.abs(event.clientY - drag.y)) {
        root.dataset.drag = "oui";
        turnTo(drag.turn + dx * 0.2);
      }
    }
    if (event.pointerType !== "mouse" || status !== "ready") return;
    pointer = { x: (event.clientX / window.innerWidth) * 2 - 1, y: (event.clientY / window.innerHeight) * 2 - 1 };
    // Léger parallaxe : le relief suit la souris sans bouger de place.
    if (!drag) Object.assign(hand, { parallax: pointer.x * -4, tilt: pointer.y * 2 });
  }, on);
  root.addEventListener("pointerup", endDrag, on);
  root.addEventListener("pointercancel", endDrag, on);
  document.documentElement.addEventListener("pointerleave", () => {
    pointer = null;
    Object.assign(hand, { parallax: 0, tilt: 0 });
  }, on);

  const sizes = new ResizeObserver(() => queue.add(measure));
  sizes.observe(root);
  sizes.observe(host);

  root.dataset.turn = "0";
  void start();

  return () => {
    disposed = true;
    listeners.abort();
    sizes.disconnect();
    queue.clear();
    syncLoop();
    removeScene();
    root.dataset.scene = "pending";
    delete root.dataset.rendering;
  };
}
