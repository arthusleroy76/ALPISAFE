/**
 * Quelle source de bulletin d'avalanche regarder d'après la position d'un point.
 * Les contours ci-dessous sont des esquisses faites pour AlpiSafe (quelques dizaines de sommets, aucune donnée
 * recopiée) : ils servent à proposer une source, jamais à dire qu'un bulletin couvre le point. C'est la réponse
 * de la source (zones SLF, micro-régions Euregio) qui tranche, et l'écran l'affiche telle quelle.
 * Le massif du bulletin français, lui, se lit dans les contours publiés par Météo-France (`massif-at.ts`).
 */
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { AINEVA_REGION_IDS, AINEVA_REGIONS, type AinevaRegion } from "./aineva";
import { inside, type Ring } from "./common";
import { AINEVA, ARAN } from "./coverage-italie-aran";

/** Liste des services membres de l'EAWS et de leur bulletin officiel (lue le 10/12/2026). */
export const EAWS_MEMBERS = "https://www.avalanches.org/about/#members";

export type BulletinSource = "slf" | "euregio" | "france" | "aineva" | "aran";
export type Coverage =
  | { source: Exclude<BulletinSource, "aineva">; area: string }
  | { source: "aineva"; area: string; region: AinevaRegion }
  | { source: null; area: string | null };

const ring = (...points: Array<[number, number]>): Ring => points;

const SWITZERLAND = ring(
  [5.96, 46.13], [6.05, 46.33], [6.2, 46.6], [6.7, 46.95], [7.0, 47.4], [7.58, 47.6], [8.6, 47.7], [9.55, 47.5], [9.55, 47.05],
  [10.2, 46.85], [10.45, 46.95], [10.45, 46.63], [10.1, 46.23], [9.35, 46.35], [9.05, 45.83], [8.85, 45.95], [8.7, 46.05],
  [8.45, 46.1], [8.15, 46.2], [7.87, 45.93], [7.66, 45.98], [7.17, 45.87], [7.05, 45.93], [7.045, 45.96], [7.0, 46.02], [6.92, 46.08], [6.91, 46.13], [6.83, 46.14], [6.81, 46.2],
  [6.87, 46.25], [6.875, 46.29], [6.815, 46.385], [6.8, 46.4], [6.75, 46.41], [6.45, 46.43], [6.25, 46.3], [6.25, 46.13],
);

const EUREGIO = ring(
  [10.45, 46.63], [10.48, 46.85], [10.15, 46.95], [10.15, 47.3], [10.45, 47.55], [10.9, 47.55], [11.25, 47.4], [12.0, 47.65],
  [12.45, 47.7], [12.4, 47.3], [13.0, 47.1], [13.7, 47.15], [14.2, 47.1], [14.9, 46.95], [15.05, 46.65], [14.55, 46.4],
  [13.7, 46.5], [13.0, 46.6], [12.45, 46.65], [12.25, 46.58], [11.95, 46.5], [11.85, 46.38], [11.8, 46.25], [11.85, 46.0],
  [11.65, 45.88], [11.25, 45.7], [10.85, 45.6], [10.7, 45.85], [10.5, 46.05], [10.6, 46.25], [10.45, 46.53],
);

const FRANCE = [
  ring(
    [5.8, 46.3], [6.6, 46.42], [6.82, 46.43], [6.93, 46.25], [6.93, 46.08], [7.07, 45.93],
    // Limite franco-italienne : bord est des massifs de Météo-France, en marches, à quelques centaines de mètres près.
    [7.039, 45.92], [7.039, 45.9], [7.008, 45.9], [7.008, 45.86], [6.96, 45.86], [6.96, 45.84], [6.874, 45.84], [6.874, 45.82],
    [6.816, 45.82], [6.816, 45.72], [6.846, 45.72], [6.846, 45.7], [6.907, 45.7], [6.907, 45.68], [6.92, 45.68], [6.92, 45.66],
    [7.005, 45.66], [7.005, 45.62], [6.99, 45.62], [6.99, 45.58], [7.0, 45.58], [7.0, 45.54], [7.013, 45.54], [7.013, 45.5],
    [7.062, 45.5], [7.062, 45.48], [7.118, 45.48], [7.118, 45.44], [7.152, 45.44], [7.152, 45.42], [7.187, 45.42], [7.187, 45.38],
    [7.167, 45.38], [7.167, 45.34], [7.138, 45.34], [7.138, 45.32], [7.122, 45.32], [7.122, 45.3], [7.14, 45.3], [7.14, 45.24],
    [7.103, 45.24], [7.103, 45.22], [7.087, 45.22], [7.087, 45.2], [6.966, 45.2], [6.966, 45.18], [6.949, 45.18], [6.949, 45.16],
    [6.901, 45.16], [6.901, 45.12], [6.658, 45.12], [6.658, 45.08], [6.671, 45.08], [6.671, 45.04], [6.734, 45.04], [6.734, 45.02],
    [6.755, 45.02], [6.755, 44.98], [6.769, 44.98], [6.769, 44.92], [6.776, 44.92], [6.776, 44.9], [6.804, 44.9], [6.804, 44.88],
    [6.935, 44.88], [6.935, 44.86], [7.009, 44.86], [7.009, 44.84], [7.027, 44.84], [7.027, 44.74], [7.046, 44.74], [7.046, 44.72],
    [7.081, 44.72], [7.081, 44.66], [6.952, 44.66], [6.952, 44.64], [6.967, 44.64], [6.967, 44.6], [6.941, 44.6], [6.941, 44.56],
    [6.916, 44.56], [6.916, 44.54], [6.865, 44.54], [6.865, 44.5], [6.882, 44.5], [6.882, 44.48], [6.91, 44.48], [6.91, 44.46],
    [6.95, 44.46], [6.95, 44.42], [6.904, 44.42], [6.904, 44.36], [6.927, 44.36], [6.927, 44.34], [6.947, 44.34], [6.947, 44.32],
    [6.964, 44.32], [6.964, 44.3], [7.002, 44.3], [7.002, 44.24], [7.108, 44.24], [7.108, 44.22], [7.188, 44.22], [7.188, 44.2],
    [7.4, 44.2], [7.74, 44.19],
    [7.74, 43.95],
    [7.55, 43.75], [5.9, 43.8], [5.3, 44.3], [5.08, 44.75], [5.08, 45.05], [5.5, 45.5], [5.8, 46.0],
  ),
  ring(
    [-1.8, 43.35], [-0.5, 43.3], [1.5, 43.1], [3.2, 42.8], [3.2, 42.4], [2.7, 42.31], [2.2, 42.34], [1.99, 42.34], [1.94, 42.4], [1.72, 42.47], [1.7, 42.55], [1.5, 42.59],
    [1.42, 42.59], [1.04, 42.69], [1.04, 42.784],
    // Tour du Val d'Aran : bord des massifs de Météo-France voisins.
    [1.0, 42.784], [0.975, 42.787], [0.955, 42.801], [0.934, 42.789], [0.92, 42.787], [0.9, 42.797], [0.875, 42.812], [0.855, 42.819], [0.83, 42.825],
    [0.8, 42.837], [0.775, 42.833], [0.745, 42.844], [0.728, 42.851], [0.678, 42.838], [0.679, 42.81], [0.68, 42.798], [0.668, 42.779],
    [0.66, 42.752], [0.678, 42.737], [0.684, 42.71], [0.678, 42.69], [0.66, 42.68],
    [0.15, 42.66], [-0.08, 42.67], [-0.35, 42.76], [-0.75, 42.76], [-1.8, 43.1],
  ),
  ring([8.5, 42.9], [9.6, 43.0], [9.6, 41.65], [8.7, 41.65]),
];

/** Régions voisines sans bulletin branché, en boîtes grossières [ouest, sud, est, nord] : seulement pour nommer. */
const UNCOVERED: Array<[string, [number, number, number, number]]> = [
  ["Slovénie", [13.4, 45.4, 16.6, 46.88]],
  ["Autriche (hors Tyrol et Carinthie)", [13.0, 46.6, 17.2, 49.0]],
  ["Bavière", [9.5, 47.3, 13.9, 50.0]],
  ["Autriche (hors Tyrol et Carinthie)", [9.53, 46.85, 10.25, 47.6]],
];

const within = (shape: Ring, point: Point) => inside(shape, point);

export function coverageOf(point: Point): Coverage {
  const inFrance = FRANCE.some((shape) => within(shape, point));
  if (!inFrance && ARAN.some((shape) => within(shape, point))) return { source: "aran", area: "Val d’Aran" };
  // L'Italie avant la Suisse et l'Euregio, dont les esquisses, plus larges, débordent sur elle ; la France d'abord.
  const region = inFrance ? undefined : AINEVA_REGION_IDS.find((id) => AINEVA[id].some((shape) => within(shape, point)));
  if (region) return { source: "aineva", area: AINEVA_REGIONS[region].area, region };
  if (within(SWITZERLAND, point)) return { source: "slf", area: "Suisse" };
  if (within(EUREGIO, point)) return { source: "euregio", area: "Tyrol, Haut-Adige, Trentin ou Carinthie" };
  if (inFrance) return { source: "france", area: "France" };
  const named = UNCOVERED.find(([, [west, south, east, north]]) => point.lng >= west && point.lng <= east && point.lat >= south && point.lat <= north);
  return { source: null, area: named?.[0] ?? null };
}
