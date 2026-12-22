import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { clampBox, defaultBox, FLOAT_STEP, FLOAT_STEP_BIG, moveBox, resizeBox, type FloatArea, type FloatBox } from "@/domain/map/float-window";

type Drag = { x: number; y: number; start: FloatBox; last: FloatBox };

/**
 * Carte en fenêtre sur ordinateur : position et taille d'après la valeur mémorisée, toujours ramenées dans l'écran.
 * Pendant un glissé, seul le style de la fenêtre change ; la valeur n'est mémorisée qu'au relâchement.
 */
export function useFloatWindow({ root, win, enabled, stored, onCommit }: { root: RefObject<HTMLElement | null>; win: RefObject<HTMLElement | null>; enabled: boolean; stored: FloatBox | null; onCommit: (box: FloatBox) => void }) {
  const [area, setArea] = useState<FloatArea | null>(null);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const header = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? rect.top;
      const next = { width: Math.round(rect.width), height: Math.round(rect.height), top: Math.max(0, Math.round(header - rect.top)) };
      setArea((now) => (now && now.width === next.width && now.height === next.height && now.top === next.top ? now : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [root]);

  const box = enabled && area ? clampBox(stored ?? defaultBox(area), area) : null;
  const style: CSSProperties | undefined = box ? { left: box.x, top: box.y, width: box.w, height: box.h, right: "auto", bottom: "auto" } : undefined;

  /** La fenêtre telle qu'elle est à l'écran à cet instant. */
  const current = (): FloatBox | null => {
    if (!win.current || !root.current) return null;
    const rect = win.current.getBoundingClientRect();
    const origin = root.current.getBoundingClientRect();
    return { x: Math.round(rect.left - origin.left), y: Math.round(rect.top - origin.top), w: Math.round(rect.width), h: Math.round(rect.height) };
  };
  const paint = (next: FloatBox) => {
    const target = win.current?.style;
    if (!target) return;
    Object.assign(target, { left: `${next.x}px`, top: `${next.y}px`, width: `${next.w}px`, height: `${next.h}px`, right: "auto", bottom: "auto" });
  };

  const drag = useRef<Drag | null>(null);
  const begin = (event: PointerEvent<HTMLElement>) => {
    const start = current();
    if (event.button !== 0 || !start) return;
    // Sans cela, le glissé sélectionne du texte, et au doigt la page défile.
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, start, last: start };
  };
  const track = (event: PointerEvent<HTMLElement>, next: (dx: number, dy: number, from: FloatBox, area: FloatArea) => FloatBox) => {
    const now = drag.current;
    if (!now || !area) return;
    now.last = next(event.clientX - now.x, event.clientY - now.y, now.start, area);
    paint(now.last);
  };
  const end = (cancelled: boolean) => {
    const now = drag.current;
    drag.current = null;
    if (!now) return;
    if (cancelled) paint(now.start);
    else if (now.last !== now.start) onCommit(now.last);
  };
  const keys = (event: KeyboardEvent, apply: (dx: number, dy: number, from: FloatBox, area: FloatArea) => FloatBox) => {
    const step = event.shiftKey ? FLOAT_STEP_BIG : FLOAT_STEP;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    const from = current();
    if (!delta || !from || !area) return;
    event.preventDefault();
    onCommit(apply(delta[0], delta[1], from, area));
  };

  // Posée au bas de la page, la fenêtre cache le bas du panneau : on lui laisse de la place pour défiler au-dessus d'elle.
  const clear = box && area && box.y + box.h >= area.height - 48 ? area.height - box.y + 16 : 0;

  return {
    style,
    clear,
    /** Barre de titre : la déplacer à la souris, au doigt ou aux flèches. */
    grip: {
      onPointerDown: begin,
      onPointerMove: (event: PointerEvent<HTMLElement>) => track(event, (dx, dy, from, zone) => moveBox(from, dx, dy, zone)),
      onPointerUp: () => end(false),
      onPointerCancel: () => end(true),
      onKeyDown: (event: KeyboardEvent) => keys(event, (dx, dy, from, zone) => moveBox(from, dx, dy, zone)),
    },
    /** Coin en haut à gauche : s'éloigner du coin agrandit, le coin en bas à droite reste en place. */
    resize: {
      onPointerDown: begin,
      onPointerMove: (event: PointerEvent<HTMLElement>) => track(event, (dx, dy, from, zone) => resizeBox(from, -dx, -dy, zone)),
      onPointerUp: () => end(false),
      onPointerCancel: () => end(true),
      onKeyDown: (event: KeyboardEvent) => keys(event, (dx, dy, from, zone) => resizeBox(from, -dx, -dy, zone)),
    },
  };
}
