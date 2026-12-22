/** Fenêtre de carte posée sur le panneau, sur ordinateur : position et taille en pixels dans la page. */
export type FloatBox = { x: number; y: number; w: number; h: number };
/** Zone où la fenêtre peut aller : toute la largeur, du bas de l'en-tête (`top`) au bas de la page. */
export type FloatArea = { width: number; height: number; top: number };

export const FLOAT_MIN = { w: 280, h: 220 };
const FLOAT_MAX_SHARE = { w: 0.7, h: 0.8 };
const FLOAT_DEFAULT_SHARE = { w: 0.3, h: 0.45 };
const FLOAT_MARGIN = 16;
/** Pas des flèches ; Maj : le grand pas. */
export const FLOAT_STEP = 24;
export const FLOAT_STEP_BIG = 96;

const between = (value: number, min: number, max: number) => Math.round(Math.max(min, Math.min(value, max)));

function limits(area: FloatArea) {
  const room = { w: area.width, h: area.height - area.top };
  return {
    room,
    max: { w: Math.min(room.w, Math.max(FLOAT_MIN.w, Math.floor(room.w * FLOAT_MAX_SHARE.w))), h: Math.min(room.h, Math.max(FLOAT_MIN.h, Math.floor(room.h * FLOAT_MAX_SHARE.h))) },
  };
}

/** Ramène la fenêtre dans la zone : taille bornée, puis position telle qu'elle ne déborde jamais. */
export function clampBox(box: FloatBox, area: FloatArea): FloatBox {
  const { max } = limits(area);
  const w = between(box.w, Math.min(FLOAT_MIN.w, max.w), max.w);
  const h = between(box.h, Math.min(FLOAT_MIN.h, max.h), max.h);
  return { x: between(box.x, 0, area.width - w), y: between(box.y, area.top, area.height - h), w, h };
}

/** En bas à droite, environ 30 % de la largeur et 45 % de la hauteur. */
export function defaultBox(area: FloatArea): FloatBox {
  const { room } = limits(area);
  const w = Math.floor(room.w * FLOAT_DEFAULT_SHARE.w);
  const h = Math.floor(room.h * FLOAT_DEFAULT_SHARE.h);
  const size = clampBox({ x: 0, y: area.top, w, h }, area);
  return clampBox({ ...size, x: area.width - size.w - FLOAT_MARGIN, y: area.height - size.h - FLOAT_MARGIN }, area);
}

export const moveBox = (box: FloatBox, dx: number, dy: number, area: FloatArea): FloatBox => clampBox({ ...box, x: box.x + dx, y: box.y + dy }, area);

/** Le coin bas droit reste en place : la poignée est en haut à gauche, on l'éloigne du coin pour agrandir. */
export function resizeBox(box: FloatBox, dw: number, dh: number, area: FloatArea): FloatBox {
  const { max } = limits(area);
  const right = box.x + box.w;
  const bottom = box.y + box.h;
  const w = between(box.w + dw, Math.min(FLOAT_MIN.w, max.w), Math.min(max.w, right));
  const h = between(box.h + dh, Math.min(FLOAT_MIN.h, max.h), Math.min(max.h, bottom - area.top));
  return clampBox({ x: right - w, y: bottom - h, w, h }, area);
}

export function parseFloatBox(value: unknown): FloatBox | null {
  if (!value || typeof value !== "object") return null;
  const { x, y, w, h } = value as Record<string, unknown>;
  const numbers = [x, y, w, h];
  if (!numbers.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  if ((w as number) <= 0 || (h as number) <= 0) return null;
  return { x: x as number, y: y as number, w: w as number, h: h as number };
}
