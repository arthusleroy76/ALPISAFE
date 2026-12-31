/**
 * Arrêt léger sur chaque catégorie. Le navigateur s'en charge au doigt, au pavé tactile et au clavier (`scroll-snap`,
 * `accueil.css`), une catégorie par geste. Il ramène en revanche un cran de molette à son départ : dès que la molette se
 * tait, la page finit le mouvement jusqu'à la catégorie suivante, l'aimantation en pause le temps du trajet.
 */
import { restingPoint, stopsOf } from "@/features/accueil/logique/snap";

/** Silence de la molette et de la page après lequel le geste est fini. Chrome n'aimante la molette qu'après 500 ms. */
const QUIET_MS = 110;
/** Relances sans que la page arrive : au-delà, le navigateur reprend la main. */
const TRIES = 10;

/** Les arrêts, lus dans les styles : `scroll-snap-align` reste la seule source. */
function stops(sections: HTMLElement[]) {
  return stopsOf(sections.map((section) => {
    const { top, bottom } = section.getBoundingClientRect();
    const { scrollSnapAlign: align, scrollMarginTop } = getComputedStyle(section);
    return { start: window.scrollY + top - parseFloat(scrollMarginTop), end: window.scrollY + bottom - window.innerHeight, align };
  }), document.documentElement.scrollHeight - window.innerHeight);
}

export function mountSnap(root: HTMLElement): () => void {
  const listeners = new AbortController();
  const sections = [...root.querySelectorAll<HTMLElement>("[data-etage]"), ...root.parentElement!.querySelectorAll<HTMLElement>(":scope > .site-footer")];
  let gesture = false;
  let from = 0;
  /** Poussée de la molette depuis le dernier changement de sens. */
  let push = 0;
  let last = 0;
  let goal = 0;
  let tries = 0;
  let timer = 0;
  let frame = 0;

  const cancel = () => {
    window.clearTimeout(timer);
    window.cancelAnimationFrame(frame);
  };
  /** Le silence se juge sur une image affichée : une carte graphique débordée n'en sort aucune, la page n'a pas pu bouger. */
  const wait = () => {
    cancel();
    timer = window.setTimeout(() => { frame = window.requestAnimationFrame(settle); }, QUIET_MS);
  };

  function settle() {
    cancel();
    if (push) {
      // Un second geste pendant le trajet part du but, pas du chemin : il compte pour une catégorie de plus.
      const travelling = "molette" in root.dataset && (goal - window.scrollY) * push > 0;
      goal = restingPoint(stops(sections), from, travelling ? goal : window.scrollY, push);
      from = goal;
      push = 0;
      tries = 0;
    }
    // Un silence ne veut pas dire que la page est arrivée : sur une machine lente, le glissement met du temps à partir.
    if (Math.abs(goal - window.scrollY) <= 1 || tries >= TRIES) {
      gesture = false;
      delete root.dataset.molette;
      return;
    }
    tries += 1;
    root.dataset.molette = "";
    window.scrollTo({ top: goal, behavior: "smooth" });
    wait();
  }

  /** Une touche, un clic ou un doigt pendant le trajet : la page n'insiste pas, elle suit cette commande. */
  function yieldTo() {
    push = 0;
    tries = TRIES;
  }

  const passive = { signal: listeners.signal, passive: true };
  window.addEventListener("wheel", (event) => {
    // Ctrl et molette : zoom. De côté, dans une fenêtre ou dans une page agrandie : rien à arrêter.
    if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    if ("agrandi" in root.dataset || (event.target as Element).closest("dialog")) return;
    if (!gesture) from = last = window.scrollY;
    gesture = true;
    push = push * event.deltaY > 0 ? push + event.deltaY : event.deltaY;
    wait();
  }, passive);
  window.addEventListener("scroll", () => {
    if (!gesture) return;
    const back = (window.scrollY - last) * push < 0;
    last = window.scrollY;
    // La page repart en arrière : le navigateur la ramène au départ, inutile d'attendre qu'il ait fini.
    if (back) settle();
    else wait();
  }, passive);
  for (const command of ["keydown", "pointerdown", "touchstart"]) window.addEventListener(command, yieldTo, { ...passive, capture: true });

  const view = window.visualViewport;
  const magnified = () => root.toggleAttribute("data-agrandi", (view?.scale ?? 1) > 1.01);
  view?.addEventListener("resize", magnified, passive);
  magnified();

  return () => {
    listeners.abort();
    cancel();
    delete root.dataset.molette;
    delete root.dataset.agrandi;
  };
}
