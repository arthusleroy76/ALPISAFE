"use client";

import { useEffect, useRef } from "react";
import { dotAt, HOP_MS, hopFrames, placed, type Dot } from "./nav-dot";

/** Durée du glissement des libellés qui font place au point, ou la reprennent. */
const SLIDE_MS = 250;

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
    const lefts = new Map<Element, number>();

    const place = () => {
      const entry = header.querySelector('nav a[aria-current="page"]');
      const target = entry?.getAttribute("href") ?? null;
      const animated = target !== href && !calm.matches;
      const origin = header.getBoundingClientRect();
      // Le navigateur a déjà mis les libellés à leur nouvelle place : ils partent de l'ancienne pour y glisser.
      for (const link of header.querySelectorAll("nav a")) {
        const label = document.createRange();
        label.selectNodeContents(link);
        const seen = label.getBoundingClientRect().left - origin.left;
        // Un libellé déjà en train de glisser : son décalage est à retirer pour lire sa vraie place.
        const sliding = parseFloat(getComputedStyle(link).translate) || 0;
        const left = seen - sliding;
        const gap = (lefts.get(link) ?? left) + sliding - left;
        if (animated && Math.abs(gap) > .5) link.animate({ translate: [`${gap}px`, "0px"] }, { duration: SLIDE_MS, easing: "ease" });
        lefts.set(link, left);
      }
      href = target;
      const box = entry?.getBoundingClientRect();
      // Sans entrée courante (accueil) ou tant que les liens ne sont pas mis en page : pas de point.
      if (!entry || !box?.width) {
        dot.hidden = true;
        href = at = null;
        return;
      }
      const to = dotAt(lefts.get(entry)!, box.top - origin.top + box.height / 2);
      const moved = at && (Math.abs(at.x - to.x) > .5 || Math.abs(at.y - to.y) > .5);
      // Même entrée, même place : un saut en cours n'est pas coupé.
      if (at && !moved) return;
      // Un clic pendant un saut : le suivant part d'où le point se trouve.
      const seen = dot.getBoundingClientRect();
      const from = { x: seen.left + seen.width / 2 - origin.left, y: seen.top + seen.height / 2 - origin.top };
      for (const running of dot.getAnimations()) running.cancel();
      dot.hidden = false;
      dot.style.transform = placed(to);
      if (moved && animated) dot.animate(hopFrames(from, to), HOP_MS);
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
