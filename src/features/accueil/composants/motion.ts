/**
 * Mouvement de l'accueil : apparitions à la lecture, lettres qui répondent à la souris, cartes inclinées et
 * boutons aimantés. Rien de tout cela avec « réduire les animations » ; sans JavaScript, tout est visible.
 */
import { letterEase, letterForce } from "@/features/accueil/logique/letters";

const RADIUS = 160;
type Glyph = { element: HTMLElement; x: number; y: number; force: number };

function animate(root: HTMLElement): () => void {
  const listeners = new AbortController();
  const on = { signal: listeners.signal };
  root.dataset.anime = "";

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
  for (const element of root.querySelectorAll(".revele, .kinetic")) seen.observe(element);

  const glyphs: Glyph[] = [...root.querySelectorAll<HTMLElement>(".lettre")].map((element) => ({ element, x: 0, y: 0, force: 0 }));
  let mouse: { x: number; y: number } | null = null;
  let loop = 0;
  let last = 0;

  /** Centres en coordonnées de page, d'après la mise en page seule : les transformations ne comptent pas. */
  function measure() {
    for (const glyph of glyphs) {
      let x = glyph.element.offsetWidth / 2;
      let y = glyph.element.offsetHeight / 2;
      for (let node: HTMLElement | null = glyph.element; node; node = node.offsetParent as HTMLElement | null) {
        x += node.offsetLeft;
        y += node.offsetTop;
      }
      Object.assign(glyph, { x, y });
    }
  }

  function tick(time: number) {
    loop = 0;
    const ease = letterEase(last ? time - last : 16);
    let moving = false;
    const at = mouse && { x: mouse.x + window.scrollX, y: mouse.y + window.scrollY };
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

  // Cartes inclinées vers le pointeur, boutons légèrement attirés par lui.
  const track = (selector: string, move: (style: CSSStyleDeclaration, x: number, y: number, box: DOMRect) => void, names: string[]) => {
    for (const element of root.querySelectorAll<HTMLElement>(selector)) {
      element.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "mouse") return;
        const box = element.getBoundingClientRect();
        move(element.style, (event.clientX - box.left) / box.width - 0.5, (event.clientY - box.top) / box.height - 0.5, box);
      }, on);
      element.addEventListener("pointerleave", () => names.forEach((name) => element.style.removeProperty(name)), on);
    }
  };
  track(".carte", (style, x, y) => {
    style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`);
    style.setProperty("--ry", `${(x * 9).toFixed(2)}deg`);
    style.setProperty("--mx", `${((x + 0.5) * 100).toFixed(1)}%`);
    style.setProperty("--my", `${((y + 0.5) * 100).toFixed(1)}%`);
  }, ["--rx", "--ry", "--mx", "--my"]);
  track(".button", (style, x, y, box) => {
    style.setProperty("--bx", `${(x * box.width * 0.16).toFixed(1)}px`);
    style.setProperty("--by", `${(y * box.height * 0.3).toFixed(1)}px`);
  }, ["--bx", "--by"]);

  return () => {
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
