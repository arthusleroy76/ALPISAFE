/**
 * Quelle source de bulletin d'avalanche regarder d'après la position d'un point.
 * Les contours ci-dessous sont des esquisses faites pour AlpiSafe (quelques dizaines de sommets, aucune donnée
 * recopiée) : ils servent à proposer une source, jamais à dire qu'un bulletin couvre le point. C'est la réponse
 * de la source (zones SLF, micro-régions Euregio) qui tranche, et l'écran l'affiche telle quelle.
 * L'Italie (AINEVA) et le Val d'Aran n'ont pas d'esquisse : leurs micro-régions se lisent dans `donnees/italy-aran-at.ts`,
 * qui passe avant cette fonction.
 * Le massif du bulletin français, lui, se lit dans les contours publiés par Météo-France (`massif-at.ts`).
 */
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { AinevaRegion } from "./aineva";
import { inside, type Ring } from "./common";

/** Liste des services membres de l'EAWS et de leur bulletin officiel (lue le 10/12/2026). */
export const EAWS_MEMBERS = "https://www.avalanches.org/about/#members";

export type BulletinSource = "slf" | "euregio" | "france" | "aineva" | "aran";
export type Coverage =
  | { source: Exclude<BulletinSource, "aineva">; area: string }
  | { source: "aineva"; area: string; region: AinevaRegion }
  | { source: null; area: string | null };

export const EUREGIO_AREA = "Tyrol, Haut-Adige, Trentin ou Carinthie";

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
    [5.8, 46.3], [6.6, 46.42], [6.82, 46.43], [6.93, 46.25], [6.93, 46.08], [7.07, 45.93], [7.02, 45.86], [6.91, 45.83], [6.9, 45.75], [7.0, 45.69], [7.15, 45.5],
    [7.21, 45.4], [7.2, 45.25], [7.05, 45.1], [6.95, 45.1], [7.1, 44.7], [7.0, 44.4], [7.4, 44.2], [7.74, 44.19], [7.74, 43.95],
    [7.55, 43.75], [5.9, 43.8], [5.3, 44.3], [5.08, 44.75], [5.08, 45.05], [5.5, 45.5], [5.8, 46.0],
  ),
  ring(
    [-1.8, 43.35], [-0.5, 43.3], [1.5, 43.1], [3.2, 42.8], [3.2, 42.4], [2.7, 42.31], [2.2, 42.34], [1.99, 42.34], [1.94, 42.4], [1.72, 42.47], [1.7, 42.55], [1.5, 42.59],
    [1.42, 42.59], [0.7, 42.67], [0.15, 42.66], [-0.08, 42.67], [-0.35, 42.76], [-0.75, 42.76], [-1.8, 43.1],
  ),
  ring([8.5, 42.9], [9.6, 43.0], [9.6, 41.65], [8.7, 41.65]),
];

/** Massifs français hors du bulletin d'avalanche de Météo-France, qui ne couvre que Alpes, Pyrénées et Corse. */
const FRENCH_WITHOUT_BULLETIN = ["Vosges", "Jura", "Massif central"];
export const hasNoFrenchBulletin = (area: string | null | undefined) => FRENCH_WITHOUT_BULLETIN.includes(area ?? "");
/** Bulletin Sécurité Montagne, qui reprend les avertissements « coulée de neige » (page lue le 28/12/2026). */
export const MOUNTAIN_SAFETY_BULLETIN = "https://meteofrance.com/la-fabrique-prototypes/bulletin-securite-montagne";

/** Régions voisines sans bulletin branché, en boîtes grossières [ouest, sud, est, nord] : seulement pour nommer. */
const UNCOVERED: Array<[string, [number, number, number, number]]> = [
  ["Vosges", [6.5, 47.7, 7.45, 48.75]],
  ["Jura", [5.2, 46.1, 6.9, 47.5]],
  ["Massif central", [1.7, 43.6, 4.7, 46.4]],
  ["Slovénie", [13.65, 45.4, 16.6, 46.88]],
  ["Autriche (hors Tyrol et Carinthie)", [13.0, 46.6, 17.2, 49.0]],
  ["Bavière", [9.5, 47.3, 13.9, 50.0]],
  ["Autriche (hors Tyrol et Carinthie)", [9.53, 46.85, 10.25, 47.6]],
];

const within = (shape: Ring, point: Point) => inside(shape, point);

export function coverageOf(point: Point): Coverage {
  if (within(SWITZERLAND, point)) return { source: "slf", area: "Suisse" };
  if (within(EUREGIO, point)) return { source: "euregio", area: EUREGIO_AREA };
  if (FRANCE.some((shape) => within(shape, point))) return { source: "france", area: "France" };
  const named = UNCOVERED.find(([, [west, south, east, north]]) => point.lng >= west && point.lng <= east && point.lat >= south && point.lat <= north);
  return { source: null, area: named?.[0] ?? null };
}
