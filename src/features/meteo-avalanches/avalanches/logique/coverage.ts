/**
 * Quelle source de bulletin d'avalanche regarder d'après la position d'un point.
 * Les contours ci-dessous sont des esquisses faites pour AlpiSafe (quelques dizaines de sommets, aucune donnée
 * recopiée, sauf la frontière du Jura) : ils servent à proposer une source, jamais à dire qu'un bulletin couvre le point. C'est la réponse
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

/**
 * Frontière franco-suisse de Chancy à Bâle : limites des départements 01, 39, 25, 90 et 68 (IGN, ADMIN EXPRESS,
 * Licence Ouverte 2.0, lues le 28/12/2026), simplifiées à environ 400 m.
 */
const JURA_BORDER: Ring = [
  [5.995, 46.182], [5.964, 46.197], [5.973, 46.203], [5.975, 46.215], [5.993, 46.215], [5.99, 46.222], [6.002, 46.22], [6.034, 46.239],
  [6.046, 46.231], [6.063, 46.246], [6.088, 46.247], [6.101, 46.238], [6.124, 46.251], [6.102, 46.285], [6.12, 46.294], [6.12, 46.313],
  [6.138, 46.339], [6.17, 46.366], [6.159, 46.38], [6.15, 46.378], [6.098, 46.409], [6.064, 46.416], [6.086, 46.444], [6.073, 46.465],
  [6.097, 46.481], [6.113, 46.51], [6.138, 46.531], [6.144, 46.528], [6.157, 46.545], [6.11, 46.576], [6.179, 46.616], [6.282, 46.691],
  [6.372, 46.724], [6.368, 46.729], [6.385, 46.731], [6.395, 46.748], [6.43, 46.757], [6.452, 46.774], [6.458, 46.789], [6.435, 46.801],
  [6.431, 46.812], [6.441, 46.816], [6.443, 46.833], [6.46, 46.851], [6.465, 46.89], [6.433, 46.929], [6.496, 46.974], [6.505, 46.966],
  [6.593, 46.992], [6.618, 46.992], [6.64, 47.003], [6.659, 47.027], [6.719, 47.051], [6.692, 47.067], [6.706, 47.074], [6.703, 47.082],
  [6.742, 47.091], [6.747, 47.098], [6.741, 47.11], [6.806, 47.131], [6.85, 47.156], [6.858, 47.165], [6.841, 47.171], [6.874, 47.185],
  [6.881, 47.201], [6.956, 47.243], [6.947, 47.251], [6.952, 47.27], [6.941, 47.287], [6.997, 47.296], [7.016, 47.313], [7.01, 47.325],
  [7.046, 47.326], [7.057, 47.334], [7.062, 47.344], [7.05, 47.348], [7.05, 47.361], [7.016, 47.373], [6.975, 47.36], [6.903, 47.36],
  [6.879, 47.353], [6.884, 47.373], [6.914, 47.388], [6.913, 47.405], [6.938, 47.406], [6.94, 47.433], [6.964, 47.436], [6.97, 47.447],
  [7.002, 47.454], [6.983, 47.495], [7.022, 47.504], [7.075, 47.488], [7.128, 47.504], [7.162, 47.49], [7.201, 47.494], [7.177, 47.468],
  [7.17, 47.443], [7.196, 47.435], [7.233, 47.439], [7.247, 47.42], [7.282, 47.435], [7.33, 47.442], [7.386, 47.432], [7.403, 47.435],
  [7.456, 47.471], [7.421, 47.48], [7.433, 47.497], [7.477, 47.48], [7.511, 47.497], [7.498, 47.521], [7.522, 47.514], [7.531, 47.528],
  [7.519, 47.535], [7.502, 47.528], [7.499, 47.54], [7.557, 47.565], [7.566, 47.578], [7.585, 47.576], [7.589, 47.59],
];

const SWITZERLAND = ring(
  [5.96, 46.13], ...JURA_BORDER, [8.6, 47.7], [9.55, 47.5], [9.55, 47.05],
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
    [6.6, 46.42], [6.82, 46.43], [6.93, 46.25], [6.93, 46.08], [7.07, 45.93], [7.02, 45.86], [6.91, 45.83], [6.9, 45.75], [7.0, 45.69], [7.15, 45.5],
    [7.21, 45.4], [7.2, 45.25], [7.05, 45.1], [6.95, 45.1], [7.1, 44.7], [7.0, 44.4], [7.4, 44.2], [7.74, 44.19], [7.74, 43.95],
    [7.55, 43.75], [5.9, 43.8], [5.3, 44.3], [5.08, 44.75], [5.08, 45.05], [5.5, 45.5], [5.8, 46.0], [5.96, 46.13], [6.25, 46.13], [6.25, 46.3], [6.45, 46.43],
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
