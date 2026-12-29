"use client";

import { useEffect } from "react";

/** Charge la déformation des boutons après le premier rendu : rien n'en dépend pour s'en servir. */
export function BoutonsLiquides() {
  useEffect(() => {
    let debrancher: (() => void) | undefined;
    let parti = false;
    void import("./boutons-liquides").then((module) => {
      if (!parti) debrancher = module.brancher();
    });
    return () => {
      parti = true;
      debrancher?.();
    };
  }, []);
  return null;
}
