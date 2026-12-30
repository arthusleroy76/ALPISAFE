"use client";

import { useEffect } from "react";

/** Charge la déformation des boutons au premier survol à la souris ou au stylet : rien au chargement, rien au doigt. */
export function BoutonsLiquides() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    let debrancher: (() => void) | undefined;
    let parti = false;
    const attente = new AbortController();
    let demande = false;
    let dernier: PointerEvent;
    // Le pointeur peut s'arrêter sur un bouton avant l'arrivée du script : on lui donne le dernier passage, pas le premier.
    document.addEventListener("pointerover", (event) => {
      dernier = event;
      if (demande || event.pointerType === "touch") return;
      demande = true;
      void import("./boutons-liquides").then((module) => {
        attente.abort();
        if (!parti) debrancher = module.brancher(dernier);
      }).catch(() => attente.abort()); // Hors ligne : les boutons gardent leur survol simple.
    }, { signal: attente.signal, passive: true });
    return () => {
      parti = true;
      attente.abort();
      debrancher?.();
    };
  }, []);
  return null;
}
