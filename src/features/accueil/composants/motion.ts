/**
 * Mouvement de l'accueil : le titre et les catégories apparaissent, les lettres répondent à la souris, la page
 * s'arrête sur chaque catégorie. Rien de tout cela avec « réduire les animations » ; sans JavaScript, tout est visible.
 */
import { letterEase, letterForce } from "@/features/accueil/logique/letters";
import { mountSnap } from "./snap";

const RADIUS = 160;
type Glyph = { element: HTMLElement; x: number; y: number; force: number };

function animate(root: HTMLElement): () => void {
  const listeners = new AbortController();
  const on = { signal: listeners.signal };
  // Une catégorie déjà à l'écran reste là : la cacher pour la faire réapparaître la ferait clignoter.
  for (const element of root.querySelectorAll(".revele")) {
    const { top, bottom } = element.getBoundingClientRect();
    if (top < window.innerHeight && bottom > 0) element.setAttribute("data-vu", "");
  }
  root.dataset.anime = "";
  const stopSnap = mountSnap(root);

  const seen = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.setAttribute("data-vu", "");
        seen.unobserve(target);
      }
    },
    { threshold: 0.15 },
  );
  for (const element of root.querySelectorAll(".kinetic, .revele")) seen.observe(element);

  const glyphs: Glyph[] = [...root.querySelectorAll<HTMLElement>(".lettre")].map((element) => ({ element, x: 0, y: 0, force: 0 }));
  const title = root.querySelector<HTMLElement>("h1");
  let mouse: { x: number; y: number } | null = null;
  let loop = 0;
  let last = 0;

  /** Centres relatifs au titre, d'après la mise en page seule : les transformations des lettres ne comptent pas. */
  function measure() {
    const place = (element: HTMLElement) => {
      let [x, y] = [0, 0];
      for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) {
        x += node.offsetLeft;
        y += node.offsetTop;
      }
      return [x, y];
    };
    if (!title) return;
    const [left, top] = place(title);
    for (const glyph of glyphs) {
      const [x, y] = place(glyph.element);
      Object.assign(glyph, { x: x - left + glyph.element.offsetWidth / 2, y: y - top + glyph.element.offsetHeight / 2 });
    }
  }

  function tick(time: number) {
    loop = 0;
    const ease = letterEase(last ? time - last : 16);
    let moving = false;
    // Le titre peut être fixe ou descendre : sa place se lit à chaque image.
    const box = mouse && title?.getBoundingClientRect();
    const at = mouse && box && { x: mouse.x - box.left, y: mouse.y - box.top };
    for (const glyph of glyphs) {
      const dx = at ? at.x - glyph.x : 0;
      const dy = at ? at.y - glyph.y : 0;
      const wanted = at ? letterForce(dx, dy, RADIUS) : 0;
      if (glyph.force === 0 && wanted === 0) continue;
      glyph.force += (wanted - glyph.force) * ease;
      if (Math.abs(wanted - glyph.force) < 0.004) glyph.force = wanted;
      else moving = true;
      const { style } = glyph.element;
      style.setProperty("--f", glyph.force.toFixed(3));
      style.setProperty("--dx", (dx / RADIUS).toFixed(2));
      style.setProperty("--dy", (dy / RADIUS).toFixed(2));
    }
    last = moving ? time : 0;
    if (moving) wake();
  }
  const wake = () => {
    if (!loop) loop = requestAnimationFrame(tick);
  };

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    mouse = { x: event.clientX, y: event.clientY };
    wake();
  }, { ...on, passive: true });
  window.addEventListener("scroll", wake, { ...on, passive: true });
  document.documentElement.addEventListener("pointerleave", () => {
    mouse = null;
    wake();
  }, on);
  const sizes = new ResizeObserver(measure);
  sizes.observe(root);
  void document.fonts.ready.then(measure);

  return () => {
    stopSnap();
    listeners.abort();
    seen.disconnect();
    sizes.disconnect();
    cancelAnimationFrame(loop);
    for (const { element } of glyphs) for (const name of ["--f", "--dx", "--dy"]) element.style.removeProperty(name);
    for (const element of root.querySelectorAll("[data-vu]")) element.removeAttribute("data-vu");
    delete root.dataset.anime;
  };
}

export function mountMotion(root: HTMLElement): () => void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let stop = reduced.matches ? null : animate(root);
  const change = () => {
    stop?.();
    stop = reduced.matches ? null : animate(root);
  };
  reduced.addEventListener("change", change);
  return () => {
    reduced.removeEventListener("change", change);
    stop?.();
  };
}
