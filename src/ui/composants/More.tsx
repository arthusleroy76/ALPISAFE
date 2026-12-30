"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

const MARGIN = 12;
const GAP = 6;

/**
 * Info secondaire derrière un (i) : une bulle près du bouton, fermée au départ. Le texte reste dans le DOM
 * (lecteurs d'écran, impression). Sans JavaScript, l'attribut HTML `popover` ouvre quand même la bulle ;
 * un navigateur qui ne le gère pas montre le texte en clair, sans bouton.
 * Ne mets jamais ici une limite qui change la lecture d'une donnée : elle se lit sans geste.
 */
export function More({ label = "Ce qui part", children }: { label?: string; children: ReactNode }) {
  const bubbleId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const node = bubble.current;
    if (!node) return;
    let placedAt: DOMRect | null = null;
    const place = () => {
      const anchor = button.current?.getBoundingClientRect();
      if (!anchor) return;
      placedAt = anchor;
      const width = Math.min(22 * parseFloat(getComputedStyle(document.documentElement).fontSize), window.innerWidth - 2 * MARGIN);
      const room = window.innerHeight - anchor.bottom;
      const below = room >= 160 || room >= anchor.top;
      node.style.margin = "0";
      node.style.right = "auto";
      node.style.left = `${Math.max(MARGIN, Math.min(anchor.left, window.innerWidth - width - MARGIN))}px`;
      node.style.top = below ? `${anchor.bottom + GAP}px` : "auto";
      node.style.bottom = below ? "auto" : `${window.innerHeight - anchor.top + GAP}px`;
      node.style.maxHeight = `${(below ? window.innerHeight - anchor.bottom : anchor.top) - GAP - MARGIN}px`;
    };
    const close = () => node.hidePopover();
    // Le navigateur annonce un défilement après coup : celui d'avant le clic peut arriver une fois la bulle ouverte.
    const closeIfMoved = () => {
      const anchor = button.current?.getBoundingClientRect();
      if (anchor && placedAt && Math.abs(anchor.top - placedAt.top) < 1 && Math.abs(anchor.left - placedAt.left) < 1) return;
      close();
    };
    const onToggle = (event: Event) => {
      const opened = (event as ToggleEvent).newState === "open";
      setOpen(opened);
      if (opened) {
        window.addEventListener("scroll", closeIfMoved, true);
        window.addEventListener("resize", close);
      } else {
        window.removeEventListener("scroll", closeIfMoved, true);
        window.removeEventListener("resize", close);
      }
    };
    const onBeforeToggle = (event: Event) => (event as ToggleEvent).newState === "open" && place();
    node.addEventListener("beforetoggle", onBeforeToggle);
    node.addEventListener("toggle", onToggle);
    return () => {
      node.removeEventListener("beforetoggle", onBeforeToggle);
      node.removeEventListener("toggle", onToggle);
      window.removeEventListener("scroll", closeIfMoved, true);
      window.removeEventListener("resize", close);
    };
  }, []);

  return (
    <span className="info">
      <button ref={button} type="button" className="info-button" popoverTarget={bubbleId} aria-label={`${label} : plus d’infos`} aria-expanded={open} aria-controls={bubbleId}>
        <span aria-hidden="true">i</span>
      </button>
      <span ref={bubble} id={bubbleId} popover="auto" className="info-bubble">{children}</span>
    </span>
  );
}
