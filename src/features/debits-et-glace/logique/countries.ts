/**
 * Quels pays interroger pour un départ : contours très simplifiés (longitude, latitude), tracés à la main par AlpiSafe.
 * Ils ne disent jamais dans quel pays est un point ; ils évitent seulement de demander des stations à l'autre bout des Alpes.
 */
import { distanceToLineKm } from "./hydro";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

export type Country = "fr" | "ch" | "at" | "it-bz";

/** Le rayon de recherche (15 km) et 10 km d'imprécision des contours. */
const MARGIN_KM = 25;

type Outline = ReadonlyArray<readonly [number, number]>;

const OUTLINES: Record<Country, Outline[]> = {
  fr: [
    [[-4.8, 48.4], [-1.9, 49.7], [1.6, 50.9], [2.5, 51.1], [4.2, 50.1], [5.8, 49.55], [8.2, 48.97], [7.55, 47.6], [7.0, 47.45], [6.1, 46.6], [6.0, 46.1], [6.8, 46.4], [7.0, 45.87], [7.1, 45.2], [6.9, 44.9], [6.9, 44.3], [7.7, 44.1], [7.5, 43.75], [6.0, 43.0], [3.0, 43.2], [3.2, 42.4], [0.7, 42.7], [-1.8, 43.35], [-1.2, 46.0], [-4.8, 47.8]],
    [[8.55, 42.4], [9.35, 43.05], [9.55, 42.1], [9.2, 41.35], [8.7, 41.7]],
  ],
  ch: [[[6.0, 46.1], [6.1, 46.6], [7.0, 47.45], [7.6, 47.6], [8.6, 47.8], [9.6, 47.55], [9.5, 47.05], [10.45, 46.9], [10.45, 46.55], [10.05, 46.22], [9.3, 46.5], [9.0, 45.82], [8.4, 46.45], [7.85, 45.92], [7.0, 45.87], [6.8, 46.4], [6.25, 46.25]]],
  at: [[[9.53, 47.27], [9.75, 47.58], [10.45, 47.55], [11.0, 47.4], [12.2, 47.7], [13.0, 47.5], [12.75, 48.1], [13.8, 48.75], [15.0, 49.0], [16.9, 48.7], [17.15, 48.0], [16.1, 46.85], [15.0, 46.6], [13.7, 46.52], [12.7, 46.65], [12.15, 47.05], [11.0, 46.8], [10.45, 46.87], [10.1, 46.85], [9.6, 47.05]]],
  "it-bz": [[[10.38, 46.55], [10.45, 46.87], [11.0, 46.77], [11.5, 47.0], [12.15, 47.08], [12.45, 46.68], [12.05, 46.5], [11.6, 46.48], [11.25, 46.22], [11.1, 46.45], [10.55, 46.45]]],
};

/** Vrai quand un rayon horizontal partant du point croise le contour un nombre impair de fois. */
function inside({ lat, lng }: Point, outline: Outline): boolean {
  let crossed = false;
  outline.forEach(([x1, y1], i) => {
    const [x2, y2] = outline[(i + 1) % outline.length];
    if (y1 > lat !== y2 > lat && lng < x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1)) crossed = !crossed;
  });
  return crossed;
}

export const isNear = (country: Country, point: Point) =>
  OUTLINES[country].some((outline) => inside(point, outline) || distanceToLineKm(point, [...outline, outline[0]]) <= MARGIN_KM);

export const countriesNear = (point: Point): Country[] => (Object.keys(OUTLINES) as Country[]).filter((country) => isNear(country, point));
