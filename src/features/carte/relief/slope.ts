/**
 * Pentes calculées sur le relief (Mapterhorn), pour tout l'arc alpin, avec les classes et les couleurs
 * de la carte des pentes de l'IGN : une même couleur dit la même pente des deux côtés de la frontière.
 * Choix validé par la personne le 11/12/2026. Moins fin que la carte de l'IGN : la maille dépend du pays.
 */
import { SLOPE_CLASSES } from "@/features/carte/logique/slopes";
import { eachGradient } from "./horn";

/** Sous ce zoom, un pixel de relief couvre plus de 13 m : les pentes courtes et raides s'adoucissent. */
export const COMPUTED_SLOPES_MIN_ZOOM = 12;

type SlopeClass = (typeof SLOPE_CLASSES)[number];

export function slopeClassOf(degrees: number): SlopeClass | null {
  return [...SLOPE_CLASSES].reverse().find((c) => degrees >= c.from) ?? null;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Image RGBA de la tuile : chaque pixel de 30° et plus prend la couleur de sa classe, les autres restent transparents. */
export function slopeRaster(rgba: ArrayLike<number>, size: number, resolution: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const colours = new Map(SLOPE_CLASSES.map((c) => [c.from, [...rgb(c.swatch), 255]]));
  eachGradient(rgba, size, resolution, (pixel, east, south) => {
    const found = slopeClassOf((Math.atan(Math.hypot(east, south)) * 180) / Math.PI);
    if (found) out.set(colours.get(found.from)!, pixel * 4);
  });
  return out;
}
