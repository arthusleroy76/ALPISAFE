"use client";

import { useEffect, useRef } from "react";
import { dotAt, HOP_MS, hopFrames, placed, type Dot } from "./nav-dot";

/** Durée du glissement des libellés qui font place au point, ou la reprennent. */
const SLIDE_MS = 250;

/** Le décalage d'un libellé en train de glisser : à retirer pour lire sa vraie place. */
const slideOf = (element: Element) => parseFloat(getComputedStyle(element).translate) || 0;

/** Le bord gauche du texte, sans la place gardée pour le point, là où la mise en page le place. */
function labelLeft(entry: Element) {
  const label = document.createRange();
  label.selectNodeContents(entry);
  return label.getBoundingClientRect().left - slideOf(entry);
}

/**
 * Le point à gauche de l'entrée courante. Il est seul dans l'en-tête, qui reste d'une page à l'autre : il saute de
 * l'ancienne entrée à la nouvelle, et les libellés s'écartent pour lui. Décor : l'entrée courante se dit par
 * `aria-current` et sa graisse.
 */
export function NavDot() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const dot = ref.current!;
    const header = dot.parentElement!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let href: string | null = null;
    let at: Dot | null = null;
    let lefts = new Map<HTMLElement, number>();

    /** Le navigateur a déjà mis les libellés à leur nouvelle place : ils partent de l'ancienne pour y glisser. */
    const slide = (animated: boolean) => {
      const origin = header.getBoundingClientRect().left;
      const next = new Map<HTMLElement, number>();
      for (const entry of header.querySelectorAll<HTMLElement>("nav a")) {
        const left = labelLeft(entry) - origin;
        const gone = (lefts.get(entry) ?? left) + slideOf(entry) - left;
        if (animated && Math.abs(gone) > .5) entry.animate([{ translate: `${gone}px` }, { translate: "0px" }], { duration: SLIDE_MS, easing: "ease" });
        next.set(entry, left);
      }
      lefts = next;
    };

    const place = () => {
      const entry = header.querySelector<HTMLElement>('nav a[aria-current="page"]');
      const target = entry?.getAttribute("href") ?? null;
      const changed = target !== href;
      const origin = header.getBoundingClientRect();
      const box = entry?.getBoundingClientRect();
      // Sans entrée courante (accueil) ou tant que les liens ne sont pas mis en page : pas de point.
      if (!entry || !box?.width) {
        dot.hidden = true;
        href = at = null;
        slide(changed && !calm.matches);
        return;
      }
      const to = dotAt({ left: labelLeft(entry), top: box.top, height: box.height }, origin);
      slide(changed && !calm.matches);
      const moved = at && (Math.abs(at.x - to.x) > .5 || Math.abs(at.y - to.y) > .5);
      // Même entrée, même place : un saut en cours n'est pas coupé.
      if (!dot.hidden && !moved && at) return;
      // Un clic pendant un saut : le suivant part d'où le point se trouve.
      const seen = dot.getBoundingClientRect();
      const from = { x: seen.left + seen.width / 2 - origin.left, y: seen.top + seen.height / 2 - origin.top };
      for (const running of dot.getAnimations()) running.cancel();
      dot.hidden = false;
      dot.style.transform = placed(to);
      if (moved && changed && !calm.matches) dot.animate(hopFrames(from, to), { duration: HOP_MS, easing: "linear" });
      href = target;
      at = to;
    };

    const changes = new MutationObserver(place);
    changes.observe(header, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current"] });
    // Une entrée qui change de largeur (police chargée, fenêtre) déplace ses voisines.
    const sizes = new ResizeObserver(place);
    for (const element of [header, ...header.querySelectorAll("nav")]) sizes.observe(element);
    void document.fonts.ready.then(place);
    place();
    return () => {
      changes.disconnect();
      sizes.disconnect();
    };
  }, []);

  return <span ref={ref} className="nav-dot" aria-hidden="true" hidden />;
}
