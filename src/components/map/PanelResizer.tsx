"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { clampPanelWidth, PANEL_MIN_WIDTH, PANEL_SIZE_KEY, parsePanelSize, type PanelSize } from "@/domain/map/panel-size";
import { fr } from "@/i18n/fr";

const KEY_STEP = 32;
const VARS = { w: "--panel-user", h: "--sheet-user" } as const;

const apply = (axis: keyof PanelSize, value: string) => {
  const style = document.documentElement.style;
  if (value) style.setProperty(VARS[axis], value);
  else style.removeProperty(VARS[axis]);
};

/** `value` absent : retour à la taille par défaut. */
function save(axis: keyof PanelSize, value: number | undefined) {
  apply(axis, value === undefined ? "" : `${value}px`);
  try {
    window.localStorage.setItem(PANEL_SIZE_KEY, JSON.stringify({ ...parsePanelSize(window.localStorage.getItem(PANEL_SIZE_KEY)), [axis]: value }));
  } catch {
    /* stockage indisponible : la taille vaut pour cette visite */
  }
}

/** Séparation entre le panneau et la carte, sur ordinateur : souris, doigt ou flèches. */
export function PanelResizer({ panel }: { panel: RefObject<HTMLElement | null> }) {
  const [box, setBox] = useState<{ width: number; total: number } | null>(null);
  const drag = useRef<{ x: number; before: string; moved: boolean } | null>(null);
  useEffect(() => {
    const element = panel.current!;
    const observer = new ResizeObserver(() => setBox({ width: Math.round(element.getBoundingClientRect().width), total: element.parentElement!.clientWidth }));
    observer.observe(element);
    observer.observe(element.parentElement!);
    return () => observer.disconnect();
  }, [panel]);

  const widthAt = (clientX: number) => {
    const explorer = panel.current!.parentElement!.getBoundingClientRect();
    return clampPanelWidth(clientX - explorer.left, explorer.width);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!box) return;
    // Mesuré à l'instant : deux touches rapprochées arrivent avant la mesure de l'observateur.
    const width = Math.round(panel.current!.getBoundingClientRect().width);
    const target = { ArrowLeft: width - KEY_STEP, ArrowRight: width + KEY_STEP, Home: PANEL_MIN_WIDTH, End: box.total }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    save("w", clampPanelWidth(target, box.total));
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    // Sans cela, le glissé sélectionne le texte du panneau.
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, before: document.documentElement.style.getPropertyValue(VARS.w), moved: false };
  };
  const onPointerMove = (event: PointerEvent) => {
    const current = drag.current;
    // Un clic n'est pas un glissé : il ne fige pas en pixels le partage en proportion.
    if (!current || (!current.moved && Math.abs(event.clientX - current.x) < 3)) return;
    current.moved = true;
    apply("w", `${widthAt(event.clientX)}px`);
  };
  const stop = (event: PointerEvent, cancelled: boolean) => {
    const current = drag.current;
    drag.current = null;
    if (!current?.moved) return;
    if (cancelled) apply("w", current.before);
    else save("w", widthAt(event.clientX));
  };

  return (
    <div
      className="panel-resizer" role="separator" tabIndex={0} aria-label={fr.mapSize.panelWidth} aria-orientation="vertical" aria-controls="panel-content"
      aria-valuenow={box?.width} aria-valuemin={PANEL_MIN_WIDTH} aria-valuemax={box ? clampPanelWidth(box.total, box.total) : undefined}
      onKeyDown={onKeyDown} onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => stop(event, false)} onPointerCancel={(event) => stop(event, true)}
      onDoubleClick={() => save("w", undefined)}
    />
  );
}

/** Sous ce seuil, le panneau se replie ; au-delà de la plus grande demi-hauteur, il passe en grand. */
const PEEK_BELOW = 128;
// Au doigt, un appui tremble de quelques pixels : il doit rester un appui.
const DRAG_THRESHOLD = 10;

/**
 * Poignée du panneau sur téléphone : la glisser règle la hauteur. Les boutons de la poignée restent ;
 * le glissé ne commence qu'après quelques pixels, un appui reste un appui.
 */
export function useSheetDrag(panel: RefObject<HTMLElement | null>, onSheet: (size: "peek" | "half" | "full") => void) {
  const drag = useRef<{ y: number; height: number; before: string; moved: boolean } | null>(null);
  const end = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const current = drag.current;
    drag.current = null;
    if (!current?.moved) return;
    const height = Math.round(current.height + current.y - event.clientY);
    const tabs = panel.current!.parentElement!.clientHeight - panel.current!.getBoundingClientRect().bottom;
    // La même borne haute que dans `globals.css`.
    const max = Math.round(panel.current!.parentElement!.clientHeight * 0.55 - tabs);
    const snapped = height < PEEK_BELOW ? "peek" : height > max + 48 ? "full" : null;
    if (cancelled || snapped) apply("h", current.before);
    else save("h", Math.min(height, max));
    if (snapped && !cancelled) onSheet(snapped);
  };
  // Sans cela, un glissé vif laisse au navigateur un élan (invisible sous `touch-action: none`) :
  // sous Linux et Android, l'appui qui l'arrête est absorbé et « Réduire » touché juste après ne répond pas.
  // React n'écoute `touchmove` qu'en passif, d'où l'écouteur posé à la main.
  const noFling = useCallback((handle: HTMLElement | null) => {
    if (!handle) return;
    const prevent = (event: TouchEvent) => event.preventDefault();
    handle.addEventListener("touchmove", prevent, { passive: false });
    return () => handle.removeEventListener("touchmove", prevent);
  }, []);
  return {
    ref: noFling,
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      drag.current = { y: event.clientY, height: panel.current!.getBoundingClientRect().height, before: document.documentElement.style.getPropertyValue(VARS.h), moved: false };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = drag.current;
      // Bouton relâché hors de la poignée avant le seuil : le survol suivant ne doit rien redimensionner.
      if (current && !current.moved && !event.buttons) {
        drag.current = null;
        return;
      }
      if (!current || (!current.moved && Math.abs(event.clientY - current.y) < DRAG_THRESHOLD)) return;
      if (!current.moved) {
        current.moved = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        onSheet("half");
      }
      apply("h", `${Math.round(current.height + current.y - event.clientY)}px`);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => end(event, false),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => end(event, true),
  };
}
