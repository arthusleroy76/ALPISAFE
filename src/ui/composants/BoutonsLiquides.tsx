"use client";

import { useEffect } from "react";

/** Charge la déformation des boutons au premier survol à la souris ou au stylet : rien au chargement, rien au doigt. */
export function BoutonsLiquides() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    let debrancher: (() => void) | undefined;
    let parti = false;
    const attente = new AbortController();
    document.addEventListener("pointerover", (premier) => {
      if (premier.pointerType === "touch") return;
      attente.abort();
      void import("./boutons-liquides").then((module) => {
        if (!parti) debrancher = module.brancher(premier);
      }).catch(() => {}); // Hors ligne : les boutons gardent leur survol simple.
    }, { signal: attente.signal, passive: true });
    return () => {
      parti = true;
      attente.abort();
      debrancher?.();
    };
  }, []);
  return null;
}
