"use client";

import { useEffect, useRef } from "react";
import { dotAt, HOP_MS, hopFrames, placed, type Dot } from "./nav-dot";

/**
 * Le point au-dessus de l'entrée courante. Il est seul dans l'en-tête, qui reste d'une page à l'autre : il saute de
 * l'ancienne entrée à la nouvelle. Décor : l'entrée courante se dit par `aria-current` et sa graisse.
 */
export function NavDot() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const dot = ref.current!;
    const header = dot.parentElement!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let href: string | null = null;
    let at: Dot | null = null;

    const place = () => {
      const entry = header.querySelector<HTMLElement>('nav a[aria-current="page"]');
      const box = entry?.getBoundingClientRect();
      // Sans entrée courante (accueil) ou tant que les liens ne sont pas mis en page : pas de point.
      if (!entry || !box?.width) {
        dot.hidden = true;
        href = at = null;
        return;
      }
      const to = dotAt(box, header.getBoundingClientRect());
      const moved = at && (Math.abs(at.x - to.x) > .5 || Math.abs(at.y - to.y) > .5);
      const hop = moved && href !== entry.getAttribute("href") && !calm.matches;
      // Même entrée, même place : un saut en cours n'est pas coupé.
      if (!dot.hidden && !moved && at) return;
      for (const running of dot.getAnimations()) running.cancel();
      dot.hidden = false;
      dot.style.transform = placed(to);
      if (hop) dot.animate(hopFrames(at!, to), { duration: HOP_MS, easing: "linear" });
      href = entry.getAttribute("href");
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
