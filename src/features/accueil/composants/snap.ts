/**
 * Arrêt léger sur chaque catégorie. Le navigateur s'en charge au doigt et au clavier (`scroll-snap`, `accueil.css`),
 * mais Chrome ramène un cran de molette à son départ. Pendant un geste de molette, son aimantation se met donc en
 * pause ; le geste reste natif, puis la page finit le mouvement jusqu'à la catégorie.
 */
import { restingPoint } from "@/features/accueil/logique/snap";

/** Silence de la molette et de la page après lequel le geste est fini. */
const QUIET_MS = 110;
/** Relances sans que la page arrive (fenêtre ouverte par-dessus, défilement bloqué) : au-delà, le navigateur reprend la main. */
const TRIES = 10;

/** Les arrêts, lus dans les styles : `scroll-snap-align` reste la seule source. */
function stops(sections: HTMLElement[]): number[] {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const wanted = sections.map((section) => {
    const { top, bottom } = section.getBoundingClientRect();
    const { scrollSnapAlign, scrollMarginTop } = getComputedStyle(section);
    if (scrollSnapAlign === "start") return top - parseFloat(scrollMarginTop) + window.scrollY;
    if (scrollSnapAlign === "end") return bottom - window.innerHeight + window.scrollY;
    return (top + bottom - window.innerHeight) / 2 + window.scrollY;
  });
  return [...new Set(wanted.map((y) => Math.round(Math.min(max, Math.max(0, y)))))].sort((a, b) => a - b);
}

export function mountSnap(root: HTMLElement): () => void {
  const listeners = new AbortController();
  const sections = [...root.querySelectorAll<HTMLElement>("[data-etage]"), ...document.querySelectorAll<HTMLElement>(".site-footer")];
  let from = 0;
  /** Poussée de la molette depuis le dernier changement de sens. */
  let push = 0;
  let goal = 0;
  let tries = 0;
  let timer = 0;

  const active = () => "molette" in root.dataset;
  const wait = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(settle, QUIET_MS);
  };

  function settle() {
    if (push) {
      goal = restingPoint(stops(sections), from, window.scrollY, push);
      from = goal;
      push = 0;
      tries = 0;
    }
    // Un silence ne veut pas dire que la page est arrivée : sur une machine lente, le glissement met du temps à partir.
    if (Math.abs(goal - window.scrollY) <= 1 || tries >= TRIES) {
      delete root.dataset.molette;
      return;
    }
    tries += 1;
    window.scrollTo({ top: goal, behavior: "smooth" });
    wait();
  }

  window.addEventListener("wheel", (event) => {
    // Ctrl et molette : zoom. De côté : rien à arrêter.
    if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    if (!active()) {
      from = window.scrollY;
      root.dataset.molette = "";
    }
    push = push * event.deltaY > 0 ? push + event.deltaY : event.deltaY;
    wait();
  }, { signal: listeners.signal, passive: true });
  window.addEventListener("scroll", () => {
    if (active()) wait();
  }, { signal: listeners.signal, passive: true });

  return () => {
    listeners.abort();
    window.clearTimeout(timer);
    delete root.dataset.molette;
  };
}
