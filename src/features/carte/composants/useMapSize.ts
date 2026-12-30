"use client";

import { createContext, useEffect, useEffectEvent, type RefObject } from "react";

export type MapShown = "normal" | "large" | "hidden";

/** Agrandie, une carte prend tout l'écran : rien à faire défiler autour, un seul doigt la déplace. */
export const EnlargedMap = createContext(false);

/** Rend inerte tout ce qui n'est ni l'élément ni l'un de ses parents, et rend de quoi le défaire. */
function stillAround(element: HTMLElement) {
  const stilled: HTMLElement[] = [];
  for (let node = element; node !== document.body && node.parentElement; node = node.parentElement) {
    for (const other of node.parentElement.children) {
      if (other === node || !(other instanceof HTMLElement) || other.inert) continue;
      other.inert = true;
      stilled.push(other);
    }
  }
  return () => {
    for (const other of stilled) other.inert = false;
  };
}

/**
 * Carte agrandie : tout ce qu'elle couvre devient inerte (ni clavier ni lecture d'écran ne passent dessous), la
 * page ne défile plus, et Échap la réduit.
 */
export function useEnlarged(frame: RefObject<HTMLElement | null>, large: boolean, leave: () => void) {
  const onLeave = useEffectEvent(leave);
  useEffect(() => {
    if (!large || !frame.current) return;
    const restore = stillAround(frame.current);
    const root = document.documentElement;
    const scrolled = root.style.overflow;
    root.style.overflow = "hidden";
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onLeave();
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      root.style.overflow = scrolled;
      restore();
    };
  }, [frame, large]);
}
