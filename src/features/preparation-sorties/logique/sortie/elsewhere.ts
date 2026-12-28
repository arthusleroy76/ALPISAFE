/**
 * Registre unique des sites utiles à la préparation d'une sortie : il sert le bloc « Ailleurs pour ta sortie »
 * et la page `/fr/outils/sites-de-montagne`. Le mode de chaque site est décrit dans `docs/centralisation-sources.md`.
 * Une position n’entre dans une adresse que si son format a été vu fonctionner sur le site (23 et 24/12/2026),
 * arrondie à 0,01°. Rien n'est demandé à ces sites : un lien.
 */
import { coverageOf } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import { OFFICIAL_BRA } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { inside } from "@/features/meteo-avalanches/avalanches/logique/common";
import { toMercatorBbox, widen } from "@/shared/geo/geo";
import { SKITOUR_OUTINGS_URL } from "@/shared/validation/links";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

type Box = readonly [number, number, number, number];
type Ring = Array<[number, number]>;
type At = { lat: string; lng: string };
export type Need = "weather" | "snow" | "past" | "water" | "stories" | "roads" | "transit" | "rules" | "maps" | "huts";
/** Comment AlpiSafe se sert du site : sa donnée affichée, un équivalent calculé, ou un simple lien. */
export type Mode = "branche" | "recalcule" | "relie";
export const COUNTRIES = ["france", "suisse", "italie", "autriche", "espagne"] as const;
export type Country = (typeof COUNTRIES)[number];

/** Boîtes grossières [ouest, sud, est, nord], faites pour choisir des liens. */
const MONT_BLANC: Box = [6.7, 45.75, 7.1, 46.05];
const PYRENEES: Box = [-2.0, 42.3, 3.3, 43.4];
const FRENCH_ALPS: Box = [5.35, 44.0, 7.75, 46.45];
/** À l'est de ce méridien, un point français est en Corse : l'INRAE n'y suit pas les avalanches (pages lues le 26/12/2026). */
const CORSICA_WEST = 8;

/*
 * Esquisses faites pour choisir des liens (aucune donnée recopiée). Elles ne servent que là où les contours
 * publiés (massifs de Météo-France, micro-régions EAWS) ne disent rien : voir `donnees/elsewhere-contour.ts`.
 */
/** Frontière franco-espagnole, d'ouest en est ; l'Andorre est testée avant elle. */
const SPANISH_BORDER: Ring = [
  [-1.8, 43.38], [-1.62, 43.28], [-1.45, 43.27], [-1.38, 43.02], [-1.25, 43.03], [-1.1, 43.0], [-0.75, 42.95], [-0.53, 42.8], [-0.31, 42.83],
  [-0.1, 42.72], [0.0, 42.69], [0.17, 42.72], [0.45, 42.69], [0.66, 42.69], [0.66, 42.84], [0.75, 42.85], [0.9, 42.8], [1.07, 42.78],
  [1.17, 42.72], [1.35, 42.72], [1.45, 42.6], [1.75, 42.6], [1.73, 42.5], [1.96, 42.45], [2.0, 42.36], [2.25, 42.43], [2.6, 42.35],
  [2.75, 42.42], [3.18, 42.43],
];
/** Frontière franco-italienne, du sud au nord ; France et Italie la partagent pour ne laisser aucun vide. */
const ITALIAN_BORDER: Ring = [
  [7.53, 43.77], [7.75, 43.95], [7.72, 44.17], [7.4, 44.15], [6.9, 44.4], [7.05, 44.7], [6.7, 44.9], [6.62, 45.05], [6.72, 45.12], [6.85, 45.15],
  [6.95, 45.22], [7.1, 45.24], [7.13, 45.35], [7.15, 45.5], [7.0, 45.64], [6.81, 45.72], [6.81, 45.755], [6.875, 45.835], [6.99, 45.875], [7.05, 45.93],
];
const ANDORRA: Ring = [[1.41, 42.53], [1.43, 42.61], [1.48, 42.65], [1.55, 42.66], [1.73, 42.62], [1.79, 42.57], [1.73, 42.5], [1.6, 42.43], [1.45, 42.43]];
const FRANCE_OUTLINE: Ring = [
  ...SPANISH_BORDER, [3.2, 43.1], [4.0, 43.5], [5.0, 43.3], [5.4, 43.15], [5.9, 43.0], [6.9, 43.4], ...ITALIAN_BORDER,
  [6.8, 46.45], [6.05, 46.3], [6.2, 46.6], [7.0, 47.4], [7.6, 47.6], [8.2, 49.0], [6.1, 49.5], [4.2, 50.2], [2.5, 51.1], [1.6, 50.9],
  [-1.9, 49.7], [-4.8, 48.4], [-1.8, 46.5],
];
const CORSICA: Box = [8.5, 41.3, 9.6, 43.05];
const SWITZERLAND: Ring = [
  [5.96, 46.13], [6.05, 46.33], [6.2, 46.6], [6.7, 46.95], [7.0, 47.4], [7.58, 47.6], [8.6, 47.7], [9.55, 47.5], [9.55, 47.05],
  [10.2, 46.87], [10.3, 46.98], [10.42, 46.96], [10.45, 46.63], [10.1, 46.23], [9.35, 46.35], [9.05, 45.83], [8.85, 45.95], [8.7, 46.05],
  [8.45, 46.1], [8.15, 46.2], [7.87, 45.93], [7.66, 45.98], [7.17, 45.87], [7.05, 45.93], [7.0, 46.02], [6.92, 46.08], [6.81, 46.2],
  [6.875, 46.29], [6.8, 46.4], [6.45, 46.43], [6.25, 46.3], [6.25, 46.13],
];
const ITALY: Ring = [
  ...ITALIAN_BORDER, [7.17, 45.87], [7.66, 45.98], [7.87, 45.93], [8.15, 46.2], [8.45, 46.1], [8.85, 45.95], [9.05, 45.83], [9.35, 46.35],
  [10.1, 46.23], [10.45, 46.63], [10.45, 46.85], [11.0, 46.77], [11.5, 47.0], [12.2, 47.08], [12.4, 46.7], [13.7, 46.52], [13.6, 45.6], [18.5, 40.0],
  [15.6, 37.9], [10.0, 43.9],
];
const AUSTRIA: Ring = [
  [9.53, 47.5], [9.53, 47.27], [9.6, 46.85], [10.45, 46.85], [11.0, 46.77], [11.5, 47.0], [12.2, 47.08], [12.4, 46.7], [13.7, 46.52], [14.6, 46.4],
  [16.0, 46.65], [16.5, 47.0], [17.1, 48.0], [16.9, 48.7], [15.0, 49.0], [13.8, 48.8], [13.0, 48.3], [12.8, 47.7], [11.2, 47.4], [10.45, 47.55],
  [10.1, 47.3], [9.75, 47.55],
];
const SPAIN_PYRENEES: Ring = [...SPANISH_BORDER, [3.3, 40.5], [-2.5, 40.5], [-2.5, 43.38]];

/** Départements, Länder et régions italiennes en quelques sommets : près d'une limite, le voisin peut apparaître. */
const AREAS = {
  savoie: [[5.62, 45.6], [5.83, 45.93], [5.95, 45.85], [6.2, 45.7], [6.45, 45.72], [6.72, 45.75], [7.0, 45.65], [7.18, 45.4], [7.14, 45.2], [6.75, 45.1], [6.5, 45.05], [6.2, 45.2], [6.15, 45.4], [5.95, 45.45], [5.75, 45.4]],
  "haute-savoie": [[5.82, 45.9], [5.95, 45.85], [6.2, 45.7], [6.45, 45.72], [6.72, 45.75], [6.9, 45.83], [7.05, 45.93], [6.9, 46.1], [6.8, 46.4], [6.25, 46.35], [6.0, 46.2], [5.82, 46.1]],
  isere: [[4.75, 45.5], [4.9, 45.7], [5.2, 45.8], [5.6, 45.6], [5.75, 45.4], [5.95, 45.45], [6.15, 45.4], [6.2, 45.2], [6.36, 45.1], [6.25, 44.9], [6.0, 44.85], [5.7, 44.7], [5.45, 44.75], [5.5, 45.0], [5.1, 45.1], [4.75, 45.3]],
  "hautes-alpes": [[5.42, 44.45], [5.7, 44.7], [6.0, 44.85], [6.25, 44.9], [6.36, 45.1], [6.75, 45.05], [6.75, 44.95], [7.05, 44.8], [7.0, 44.65], [6.75, 44.6], [6.5, 44.45], [6.0, 44.45], [5.7, 44.2], [5.42, 44.3]],
  "alpes-hp": [[5.5, 44.1], [5.7, 44.2], [6.0, 44.45], [6.5, 44.45], [6.75, 44.6], [6.95, 44.45], [6.75, 44.2], [6.95, 44.1], [6.65, 43.9], [6.45, 43.7], [5.95, 43.7], [5.6, 43.75]],
  "alpes-maritimes": [[6.65, 44.1], [6.75, 44.2], [6.95, 44.35], [7.4, 44.15], [7.72, 44.16], [7.75, 43.95], [7.53, 43.77], [7.0, 43.5], [6.9, 43.5], [6.65, 43.75]],
  "pyrenees-atlantiques": [[-1.8, 43.38], [-1.5, 43.5], [-1.0, 43.55], [-0.3, 43.55], [0.0, 43.35], [-0.15, 43.0], [-0.31, 42.83], [-0.75, 42.95], [-1.45, 43.1]],
  "hautes-pyrenees": [[-0.31, 42.83], [-0.15, 43.0], [0.0, 43.35], [-0.05, 43.6], [0.45, 43.4], [0.65, 43.05], [0.45, 42.69], [0.0, 42.69], [-0.1, 42.72]],
  "haute-garonne": [[0.45, 42.69], [0.65, 43.05], [0.45, 43.4], [1.0, 43.9], [2.0, 43.6], [1.7, 43.3], [1.2, 43.1], [0.95, 42.9], [0.65, 42.8]],
  ariege: [[0.82, 42.8], [0.95, 42.9], [1.2, 43.1], [1.7, 43.3], [2.0, 43.05], [2.17, 42.65], [1.75, 42.6], [1.45, 42.6], [1.1, 42.75]],
  "pyrenees-orientales": [[1.72, 42.5], [2.0, 42.65], [2.17, 42.65], [2.5, 42.85], [3.05, 42.9], [3.18, 42.43], [2.0, 42.35]],
  "region-sud": [[4.65, 43.9], [4.75, 44.4], [5.4, 44.3], [5.7, 44.7], [6.0, 44.85], [6.36, 45.1], [6.75, 45.05], [7.05, 44.8], [6.9, 44.4], [7.4, 44.15], [7.75, 43.95], [7.53, 43.77], [6.9, 43.4], [5.9, 43.0], [5.4, 43.15], [4.65, 43.35]],
  occitanie: [[-0.33, 42.83], [-0.2, 43.6], [0.0, 43.9], [1.0, 44.2], [1.5, 45.0], [2.5, 44.9], [3.1, 44.9], [4.0, 44.5], [4.65, 44.25], [4.75, 43.9], [4.6, 43.4], [3.2, 43.1], [3.18, 42.43], [2.0, 42.35], [1.45, 42.6], [0.66, 42.69], [0.0, 42.69]],
  // Les micro-régions EAWS ne couvrent pas les fonds de vallée : ces esquisses prennent alors le relais.
  "val-aoste": [[6.81, 45.72], [6.875, 45.835], [7.05, 45.93], [7.6, 45.98], [7.9, 45.93], [7.9, 45.62], [7.55, 45.55], [7.13, 45.45], [7.0, 45.64]],
  piemont: [[6.62, 45.05], [6.95, 45.22], [7.13, 45.35], [7.13, 45.45], [7.55, 45.55], [7.9, 45.62], [7.9, 45.93], [8.45, 46.45], [8.7, 46.1], [8.7, 45.2], [9.0, 44.6], [8.0, 44.1], [7.4, 44.15], [6.9, 44.4], [7.05, 44.7], [6.7, 44.9]],
  "sud-tyrol": [[10.45, 46.5], [10.45, 46.85], [11.0, 46.77], [11.5, 47.0], [12.2, 47.08], [12.4, 46.7], [11.85, 46.45], [11.2, 46.22], [11.0, 46.45]],
  trentin: [[10.45, 45.85], [10.45, 46.45], [11.0, 46.45], [11.2, 46.22], [11.85, 46.45], [11.8, 46.0], [11.3, 45.85], [10.85, 45.65]],
  tyrol: [[10.1, 46.85], [10.1, 47.3], [10.45, 47.55], [11.2, 47.4], [12.2, 47.65], [12.6, 47.65], [12.2, 47.08], [11.5, 47.0], [11.0, 46.77], [10.45, 46.85]],
  carinthie: [[12.65, 46.65], [12.9, 47.05], [13.8, 47.05], [14.1, 47.0], [15.0, 46.75], [14.6, 46.4], [13.7, 46.52]],
  vorarlberg: [[9.53, 46.85], [10.2, 46.85], [10.2, 47.4], [9.75, 47.6], [9.53, 47.5]],
  salzbourg: [[12.1, 47.1], [12.7, 47.65], [12.95, 47.9], [13.1, 48.03], [13.4, 47.8], [13.5, 47.5], [14.0, 47.35], [13.8, 47.05], [13.3, 47.1], [12.4, 47.0]],
  "haute-autriche": [[12.95, 47.9], [12.8, 48.25], [13.8, 48.6], [14.5, 48.6], [14.9, 48.2], [14.45, 47.8], [14.2, 47.65], [13.5, 47.5], [13.4, 47.8], [13.1, 48.03]],
  styrie: [[13.5, 47.5], [14.2, 47.65], [14.45, 47.8], [15.4, 47.85], [16.15, 47.5], [16.1, 46.85], [15.0, 46.6], [14.1, 47.0], [13.8, 47.05], [14.0, 47.35]],
  "basse-autriche": [[14.45, 47.8], [14.9, 48.2], [14.5, 48.6], [15.0, 49.0], [16.9, 48.7], [17.05, 48.1], [16.15, 47.5], [15.4, 47.85]],
} satisfies Record<string, Ring>;

const EVERYWHERE = [...COUNTRIES];
type ZoneInfo = { label: string; countries: Country[] };
/** Où un site sert : le libellé affiché et les pays sous lesquels la page le range. */
const ZONES = {
  france: { label: "France", countries: ["france"] },
  "bra-france": { label: "Massifs français à bulletin d’avalanche", countries: ["france"] },
  inrae: { label: "Alpes et Pyrénées françaises", countries: ["france"] },
  "alpes-fr": { label: "Alpes françaises", countries: ["france"] },
  suisse: { label: "Suisse", countries: ["suisse"] },
  italie: { label: "Italie", countries: ["italie"] },
  autriche: { label: "Autriche", countries: ["autriche"] },
  espagne: { label: "Espagne (versant sud des Pyrénées)", countries: ["espagne"] },
  "mont-blanc": { label: "Massif du Mont-Blanc", countries: ["france", "suisse", "italie"] },
  pyrenees: { label: "Pyrénées, deux versants", countries: ["france", "espagne"] },
  savoie: { label: "Savoie", countries: ["france"] },
  "haute-savoie": { label: "Haute-Savoie", countries: ["france"] },
  isere: { label: "Isère", countries: ["france"] },
  "hautes-alpes": { label: "Hautes-Alpes", countries: ["france"] },
  "alpes-hp": { label: "Alpes-de-Haute-Provence", countries: ["france"] },
  "alpes-maritimes": { label: "Alpes-Maritimes", countries: ["france"] },
  "pyrenees-atlantiques": { label: "Pyrénées-Atlantiques", countries: ["france"] },
  "hautes-pyrenees": { label: "Hautes-Pyrénées", countries: ["france"] },
  "haute-garonne": { label: "Haute-Garonne", countries: ["france"] },
  ariege: { label: "Ariège", countries: ["france"] },
  "pyrenees-orientales": { label: "Pyrénées-Orientales", countries: ["france"] },
  "region-sud": { label: "Région Sud", countries: ["france"] },
  occitanie: { label: "Occitanie", countries: ["france"] },
  vanoise: { label: "Vanoise", countries: ["france"] },
  ecrins: { label: "Écrins", countries: ["france"] },
  mercantour: { label: "Mercantour", countries: ["france"] },
  "parc-pyrenees": { label: "Parc national des Pyrénées", countries: ["france"] },
  "val-aoste": { label: "Vallée d’Aoste", countries: ["italie"] },
  piemont: { label: "Piémont", countries: ["italie"] },
  lombardie: { label: "Lombardie", countries: ["italie"] },
  venetie: { label: "Vénétie", countries: ["italie"] },
  "sud-tyrol": { label: "Haut-Adige", countries: ["italie"] },
  trentin: { label: "Trentin", countries: ["italie"] },
  tyrol: { label: "Tyrol", countries: ["autriche"] },
  vorarlberg: { label: "Vorarlberg", countries: ["autriche"] },
  salzbourg: { label: "Land de Salzbourg", countries: ["autriche"] },
  "haute-autriche": { label: "Haute-Autriche", countries: ["autriche"] },
  styrie: { label: "Styrie", countries: ["autriche"] },
  "basse-autriche": { label: "Basse-Autriche", countries: ["autriche"] },
  carinthie: { label: "Carinthie", countries: ["autriche"] },
  navarre: { label: "Navarre", countries: ["espagne"] },
  aragon: { label: "Aragon", countries: ["espagne"] },
  catalogne: { label: "Catalogne", countries: ["espagne"] },
  aran: { label: "Val d’Aran", countries: ["espagne"] },
  andorre: { label: "Andorre", countries: ["espagne"] },
} satisfies Record<string, ZoneInfo>;

type Zone = keyof typeof ZONES;
type Site = { need: Need; mode: Mode; url: string; at?: (at: At) => string; zone?: Zone | Zone[] };

const C2C_RADIUS_M = 10_000;

/** Sorties camptocamp autour du point, les plus récentes d'abord : adresse vue fonctionner le 24/12/2026. */
function c2cOutings({ lat, lng }: At): string {
  const [x, y] = [Number(lng), Number(lat)];
  return `https://www.camptocamp.org/outings?bbox=${toMercatorBbox(widen([x, y, x, y], C2C_RADIUS_M)).map(Math.round).join(",")}`;
}

const SITES = {
  meteoblue: { need: "weather", mode: "recalcule", url: "https://www.meteoblue.com/", at: ({ lat, lng }) => `https://www.meteoblue.com/fr/meteo/semaine/${lat}N${lng}E` },
  windy: { need: "weather", mode: "branche", url: "https://www.windy.com/", at: ({ lat, lng }) => `https://www.windy.com/?${lat},${lng},10` },
  meteofranceMontagne: { need: "weather", mode: "relie", url: "https://meteofrance.com/meteo-montagne", zone: "france" },
  vigilance: { need: "weather", mode: "relie", url: "https://vigilance.meteofrance.fr/", zone: "france" },
  meteociel: { need: "weather", mode: "recalcule", url: "https://www.meteociel.fr/" },
  meteosuisse: { need: "weather", mode: "branche", url: "https://www.meteosuisse.admin.ch/", zone: "suisse" },
  meteoChamonix: { need: "weather", mode: "relie", url: "https://meteo-chamonix.org/", zone: "alpes-fr" },
  chamoniarde: { need: "weather", mode: "relie", url: "https://www.chamoniarde.com/montagne/fil-info", zone: "mont-blanc" },
  lightningmaps: { need: "weather", mode: "relie", url: "https://www.lightningmaps.org/" },
  geosphere: { need: "weather", mode: "branche", url: "https://www.geosphere.at/", zone: "autriche" },
  valleDAostaMeteo: { need: "weather", mode: "relie", url: "https://cf.regione.vda.it/", zone: "val-aoste" },
  arpaPiemonte: { need: "weather", mode: "branche", url: "https://www.arpa.piemonte.it/", zone: "piemont" },
  arpaLombardia: { need: "weather", mode: "relie", url: "https://www.arpalombardia.it/", zone: "lombardie" },
  arpaVeneto: { need: "weather", mode: "relie", url: "https://www.arpa.veneto.it/", zone: "venetie" },
  meteoBolzano: { need: "weather", mode: "branche", url: "https://meteo.provincia.bz.it/", zone: "sud-tyrol" },
  meteotrentino: { need: "weather", mode: "branche", url: "https://www.meteotrentino.it/", zone: "trentin" },
  aemetMontana: { need: "weather", mode: "relie", url: "https://www.aemet.es/es/eltiempo/prediccion/montana", zone: "espagne" },
  meteocat: { need: "weather", mode: "relie", url: "https://www.meteo.cat/", zone: "catalogne" },
  meteoAndorra: { need: "weather", mode: "relie", url: "https://www.meteo.ad/", zone: "andorre" },

  meteofrance: { need: "snow", mode: "branche", url: OFFICIAL_BRA, zone: "bra-france" },
  whiterisk: { need: "snow", mode: "branche", url: "https://whiterisk.ch/fr/welcome", zone: "suisse" },
  eaws: { need: "snow", mode: "branche", url: "https://www.avalanches.org/" },
  whiteriskAvalanches: { need: "snow", mode: "relie", url: "https://whiterisk.ch/fr/conditions/current-avalanches", zone: "suisse" },
  whiteriskSnow: { need: "snow", mode: "branche", url: "https://whiterisk.ch/fr/conditions/snow-maps", zone: "suisse" },
  whiteriskProfiles: { need: "snow", mode: "relie", url: "https://whiterisk.ch/fr/conditions/snow-profiles", zone: "suisse" },
  avalancheReport: { need: "snow", mode: "branche", url: "https://avalanche.report/", zone: ["tyrol", "sud-tyrol", "trentin"] },
  aineva: { need: "snow", mode: "branche", url: "https://bollettini.aineva.it/", zone: "italie" },
  meteomont: { need: "snow", mode: "relie", url: "https://meteomont.carabinieri.it/", zone: "italie" },
  lwdSalzburg: { need: "snow", mode: "relie", url: "https://lawine.salzburg.at/", zone: "salzbourg" },
  lwdVorarlberg: { need: "snow", mode: "relie", url: "https://www.vorarlberg.at/lawine", zone: "vorarlberg" },
  lwdSteiermark: { need: "snow", mode: "relie", url: "https://lawine-steiermark.at/", zone: "styrie" },
  lwdKaernten: { need: "snow", mode: "relie", url: "https://lawinenwarndienst.ktn.gv.at/", zone: "carinthie" },
  lwdOberoesterreich: { need: "snow", mode: "relie", url: "https://oberoesterreich.avalanche-warnings.eu/", zone: "haute-autriche" },
  lwdNiederoesterreich: { need: "snow", mode: "relie", url: "https://www.noe.gv.at/noe/Katastrophenschutz/Lawinenwarndienst.html", zone: "basse-autriche" },
  meteoAndorraSnow: { need: "snow", mode: "relie", url: "https://www.meteo.ad/estatneu", zone: "andorre" },
  icgcBulletin: { need: "snow", mode: "relie", url: "https://bpa.icgc.cat/", zone: "catalogne" },
  lauegi: { need: "snow", mode: "branche", url: "https://www.lauegi.report/", zone: "aran" },
  aemetAvalanches: { need: "snow", mode: "relie", url: "https://www.aemet.es/es/eltiempo/prediccion/montana/boletin_peligro_aludes", zone: ["aragon", "navarre"] },
  topopyreneesWinter: { need: "snow", mode: "relie", url: "https://www.topopyrenees.com/utiles/carte-hivernale/", zone: "pyrenees" },
  yeti: { need: "snow", mode: "relie", url: "https://www.camptocamp.org/yeti" },
  dataAvalanche: { need: "snow", mode: "relie", url: "https://www.data-avalanche.org/now" },
  synthesis: { need: "snow", mode: "relie", url: "https://www.data-avalanche.org/synthesis/", zone: ["alpes-fr", "suisse", "italie", "autriche"] },
  skitourenguru: { need: "snow", mode: "relie", url: "https://www.skitourenguru.com/" },
  snowmap: { need: "snow", mode: "relie", url: "https://snowmap.fr/" },
  sentineige: { need: "snow", mode: "relie", url: "https://sentineige.fr/" },

  clpa: { need: "past", mode: "relie", url: "https://map.avalanches.fr/?nom=clpa", zone: "inrae" },
  epa: { need: "past", mode: "relie", url: "https://www.avalanches.fr/donnees-publiques-epa/", zone: "inrae" },
  anenaSeason: { need: "past", mode: "relie", url: "https://anena.org/accidents/accidents-avalanche-de-la-saison/", zone: "france" },
  anenaArchives: { need: "past", mode: "relie", url: "https://anena.org/accidents/archives-et-donnees-daccidents-davalanche-en-france/", zone: "france" },

  vigicrues: { need: "water", mode: "relie", url: "https://www.vigicrues.gouv.fr/", zone: "france" },
  iceFall: { need: "water", mode: "relie", url: "https://conditions.ice-fall.com/", zone: "france" },
  camptocampIce: { need: "water", mode: "relie", url: "https://www.camptocamp.org/routes?act=ice_climbing" },
  rivermap: { need: "water", mode: "relie", url: "https://rivermap.org/map/" },
  hydrodaten: { need: "water", mode: "relie", url: "https://www.hydrodaten.admin.ch/fr", zone: "suisse" },
  gulliver: { need: "water", mode: "relie", url: "https://www.gulliver.it/", zone: "italie" },
  hydroTirol: { need: "water", mode: "relie", url: "https://hydro.tirol.gv.at/", zone: "tyrol" },
  saihEbro: { need: "water", mode: "relie", url: "https://www.saihebro.com/", zone: "espagne" },
  acaCatalunya: { need: "water", mode: "relie", url: "https://aca.gencat.cat/", zone: "catalogne" },

  camptocamp: { need: "stories", mode: "branche", url: "https://www.camptocamp.org/outings", at: c2cOutings },
  skitour: { need: "stories", mode: "relie", url: SKITOUR_OUTINGS_URL },
  altituderando: { need: "stories", mode: "relie", url: "https://www.altituderando.com/" },
  visorando: { need: "stories", mode: "relie", url: "https://www.visorando.com/" },
  topopyrenees: { need: "stories", mode: "relie", url: "https://www.topopyrenees.com/", zone: "pyrenees" },
  whympr: { need: "stories", mode: "relie", url: "https://get.whympr.com/" },
  outdooractive: { need: "stories", mode: "relie", url: "https://www.outdooractive.com/fr/" },
  komoot: { need: "stories", mode: "relie", url: "https://www.komoot.com/fr-fr" },
  openrunner: { need: "stories", mode: "relie", url: "https://www.openrunner.com/" },
  visugpx: { need: "stories", mode: "relie", url: "https://www.visugpx.com/" },
  gipfelbuch: { need: "stories", mode: "relie", url: "https://www.gipfelbuch.ch/", zone: "suisse" },
  alpenvereinaktiv: { need: "stories", mode: "relie", url: "https://www.alpenvereinaktiv.com/", zone: ["suisse", "autriche", "italie"] },
  gulliverStories: { need: "stories", mode: "relie", url: "https://www.gulliver.it/itinerari/", zone: "italie" },
  sentres: { need: "stories", mode: "relie", url: "https://www.sentres.com/", zone: "sud-tyrol" },

  savoieRoute: { need: "roads", mode: "relie", url: "https://savoie-route.fr/", zone: "savoie" },
  inforoute74: { need: "roads", mode: "relie", url: "https://www.inforoute74.fr/", zone: "haute-savoie" },
  itinisere: { need: "roads", mode: "relie", url: "https://itinisere.fr/", zone: "isere" },
  inforoute05: { need: "roads", mode: "relie", url: "https://www.inforoute05.fr/", zone: "hautes-alpes" },
  inforoute04: { need: "roads", mode: "relie", url: "https://www.inforoute04.fr/", zone: "alpes-hp" },
  inforoutes06: { need: "roads", mode: "relie", url: "https://www.inforoutes06.fr/", zone: "alpes-maritimes" },
  inforoute64: { need: "roads", mode: "relie", url: "https://www.le64.fr/inforoute64", zone: "pyrenees-atlantiques" },
  hautesPyreneesRoads: { need: "roads", mode: "relie", url: "https://inforoute.ha-py.fr/", zone: "hautes-pyrenees" },
  inforoute31: { need: "roads", mode: "relie", url: "https://www.inforoute31.fr/", zone: "haute-garonne" },
  inforoute09: { need: "roads", mode: "relie", url: "https://www.inforoute09.fr/", zone: "ariege" },
  inforoute66: { need: "roads", mode: "relie", url: "https://www.inforoute66.fr/", zone: "pyrenees-orientales" },
  bisonFute: { need: "roads", mode: "relie", url: "https://www.bison-fute.gouv.fr/", zone: "france" },
  tcsPasses: { need: "roads", mode: "relie", url: "https://www.tcs.ch/fr/tools/inforoute-situation-trafic/cols-en-suisse.php", zone: "suisse" },
  alpenPaesse: { need: "roads", mode: "relie", url: "https://alpen-paesse.ch/", zone: "suisse" },
  cciss: { need: "roads", mode: "relie", url: "https://www.cciss.it/", zone: "italie" },
  anas: { need: "roads", mode: "relie", url: "https://www.stradeanas.it/", zone: "italie" },
  verkehrBolzano: { need: "roads", mode: "relie", url: "https://verkehr.provinz.bz.it/", zone: "sud-tyrol" },
  asfinag: { need: "roads", mode: "relie", url: "https://www.asfinag.at/", zone: "autriche" },
  oeamtc: { need: "roads", mode: "relie", url: "https://www.oeamtc.at/verkehrsservice/", zone: "autriche" },
  tirolRoads: { need: "roads", mode: "relie", url: "https://www.tirol.gv.at/verkehr/", zone: "tyrol" },
  dgtTraffic: { need: "roads", mode: "relie", url: "https://etraffic.dgt.es/etrafficWEB/", zone: "espagne" },
  mobilitatAndorra: { need: "roads", mode: "relie", url: "https://www.mobilitat.ad/", zone: "andorre" },

  sncfTer: { need: "transit", mode: "relie", url: "https://www.sncf-voyageurs.com/fr/voyagez-avec-nous/en-france/ter/", zone: "france" },
  changerApproche: { need: "transit", mode: "relie", url: "https://www.changerdapproche.org/", zone: "france" },
  altibus: { need: "transit", mode: "relie", url: "https://www.altibus.com/", zone: ["savoie", "haute-savoie"] },
  zou: { need: "transit", mode: "relie", url: "https://zou.maregionsud.fr/", zone: "region-sud" },
  lio: { need: "transit", mode: "relie", url: "https://www.lio-occitanie.fr/", zone: "occitanie" },
  postauto: { need: "transit", mode: "relie", url: "https://www.postauto.ch/fr", zone: "suisse" },
  busAlpin: { need: "transit", mode: "relie", url: "https://busalpin.ch/fr/", zone: "suisse" },
  searchCh: { need: "transit", mode: "relie", url: "https://search.ch/horaire/", zone: "suisse" },
  svap: { need: "transit", mode: "relie", url: "https://www.svap.it/", zone: "val-aoste" },
  aostaTransport: { need: "transit", mode: "relie", url: "https://www.regione.vda.it/trasporti/", zone: "val-aoste" },
  suedtirolmobil: { need: "transit", mode: "relie", url: "https://www.suedtirolmobil.info/", zone: "sud-tyrol" },
  trentinoTrasporti: { need: "transit", mode: "relie", url: "https://www.trentinotrasporti.it/", zone: "trentin" },
  dolomitiBus: { need: "transit", mode: "relie", url: "https://dolomitibus.it/", zone: "venetie" },
  arrivaItalia: { need: "transit", mode: "relie", url: "https://arriva.it/", zone: "italie" },
  oebb: { need: "transit", mode: "relie", url: "https://www.oebb.at/", zone: "autriche" },
  vvt: { need: "transit", mode: "relie", url: "https://www.vvt.at/", zone: "tyrol" },
  renfe: { need: "transit", mode: "relie", url: "https://www.renfe.com/es/es", zone: "espagne" },
  mouTe: { need: "transit", mode: "relie", url: "https://mou-te.gencat.cat/", zone: "catalogne" },

  biodivSports: { need: "rules", mode: "relie", url: "https://biodiv-sports.fr/", zone: "france" },
  onfHunting: { need: "rules", mode: "relie", url: "https://www.onf.fr/chasse/les-calendriers-de-chasse-en-foret-domaniale", zone: "france" },
  ffmeSites: { need: "rules", mode: "relie", url: "https://www.ffme.fr/escalade/site-naturel/les-falaises-et-sites-naturels/sites-naturels-descalade-liste/", zone: "france" },
  vanoiseRules: { need: "rules", mode: "relie", url: "https://vanoise-parcnational.fr/votre-visite/preparer-sa-visite/la-reglementation-dans-le-coeur-du-parc", zone: "vanoise" },
  ecrinsRules: { need: "rules", mode: "relie", url: "https://www.ecrins-parcnational.fr/votre-visite/la-reglementation-dans-le-coeur-du-parc-national", zone: "ecrins" },
  mercantourRules: { need: "rules", mode: "relie", url: "https://mercantour-parcnational.fr/votre-visite/la-reglementation", zone: "mercantour" },
  pyreneesPark: { need: "rules", mode: "relie", url: "https://pyrenees-parcnational.fr/qui-sommes-nous/la-reglementation-du-parc-national-des-pyrenees", zone: "parc-pyrenees" },
  respecter: { need: "rules", mode: "relie", url: "https://www.respecter-cest-proteger.ch/", zone: "suisse" },
  wildruhe: { need: "rules", mode: "branche", url: "https://wildruhezonen.ch/", zone: "suisse" },
  granParadiso: { need: "rules", mode: "relie", url: "https://www.pngp.it/visita-il-parco", zone: ["val-aoste", "piemont"] },
  altoAdigeAlpenverein: { need: "rules", mode: "relie", url: "https://alpenverein.it/", zone: "sud-tyrol" },
  italiaParks: { need: "rules", mode: "relie", url: "https://www.parks.it/", zone: "italie" },
  hoheTauern: { need: "rules", mode: "relie", url: "https://hohetauern.at/de/", zone: "autriche" },
  bergweltTirol: { need: "rules", mode: "relie", url: "https://www.bergwelt-miteinander.at/winter.html", zone: "tyrol" },
  ordesa: { need: "rules", mode: "relie", url: "https://www.miteco.gob.es/es/parques-nacionales-oapn/red-parques-nacionales/parques-nacionales/ordesa.html", zone: "aragon" },
  aiguestortes: { need: "rules", mode: "relie", url: "https://parcsnaturals.gencat.cat/ca/xarxa-de-parcs/aiguestortes/inici/", zone: "catalogne" },
  andorraNature: { need: "rules", mode: "relie", url: "https://www.govern.ad/ca/tematiques/medi-ambient-i-sostenibilitat", zone: "andorre" },

  geoportail: { need: "maps", mode: "branche", url: "https://cartes.gouv.fr/explorer-les-cartes/", at: ({ lat, lng }) => `https://cartes.gouv.fr/explorer-les-cartes/?c=${lng},${lat}&z=13`, zone: "france" },
  iphigenie: { need: "maps", mode: "relie", url: "https://www.iphigen.ie/" },
  openTopoMap: { need: "maps", mode: "relie", url: "https://www.opentopomap.org/" },
  swisstopo: { need: "maps", mode: "branche", url: "https://map.geo.admin.ch/", at: ({ lat, lng }) => `https://map.geo.admin.ch/#/map?lang=fr&swisssearch=${lng},${lat}`, zone: "suisse" },
  geoportaleVda: { need: "maps", mode: "relie", url: "https://geoportale.regione.vda.it/", zone: "val-aoste" },
  basemapAt: { need: "maps", mode: "relie", url: "https://basemap.at/", zone: "autriche" },
  iberpix: { need: "maps", mode: "relie", url: "https://www.ign.es/iberpix", zone: "espagne" },

  refuges: { need: "huts", mode: "branche", url: "https://www.refuges.info/", at: ({ lat, lng }) => `https://www.refuges.info/nav#map=12/${lng}/${lat}` },
  topopyreneesHuts: { need: "huts", mode: "relie", url: "https://www.topopyrenees.com/utiles/cartographie-topopyrenees/carte-des-bivouacs/", zone: "pyrenees" },
  pyreneesRefuges: { need: "huts", mode: "relie", url: "https://www.pyrenees-refuges.com/", zone: "pyrenees" },
  ffcamHuts: { need: "huts", mode: "relie", url: "https://centrale.ffcam.fr/index.php", zone: "france" },
  cas: { need: "huts", mode: "relie", url: "https://www.sac-cas.ch/fr/cabanes-et-courses/portail-des-courses-du-cas/", zone: "suisse" },
  hutReservation: { need: "huts", mode: "relie", url: "https://www.hut-reservation.org/", zone: ["suisse", "autriche", "italie"] },
  rifugiVda: { need: "huts", mode: "relie", url: "https://rifugivda.it/", zone: "val-aoste" },
  rifugiLombardia: { need: "huts", mode: "relie", url: "https://www.rifugi.lombardia.it/", zone: "lombardie" },
  feecRefugis: { need: "huts", mode: "relie", url: "https://www.feec.cat/fem-muntanya/refugis/", zone: "catalogne" },
  alberguesRefugios: { need: "huts", mode: "relie", url: "https://www.alberguesyrefugios.com/", zone: "espagne" },
} satisfies Record<string, Site>;

export type ElsewhereId = keyof typeof SITES;
export type ElsewhereLink = { id: ElsewhereId; url: string; sendsPoint: boolean };
export type ElsewhereGroup = { need: Need; links: ElsewhereLink[] };
export type CatalogSite = { id: ElsewhereId; url: string; mode: Mode; sendsPoint: boolean; zones: string[]; countries: Country[] };

const NEEDS: Need[] = ["weather", "snow", "past", "water", "stories", "roads", "transit", "rules", "maps", "huts"];
const ENTRIES = Object.entries(SITES) as Array<[ElsewhereId, Site]>;

const zoneList = (site: Site): Zone[] => (site.zone ? [site.zone].flat() : []);

/** Les pays sous lesquels la page range le site ; un site sans zone sert partout. */
export function countriesOf(id: ElsewhereId): Country[] {
  const zones = zoneList(SITES[id] as Site);
  return zones.length ? [...new Set(zones.flatMap((zone) => ZONES[zone].countries as Country[]))] : EVERYWHERE;
}

/** Ce que disent les contours publiés d'un point : un massif du bulletin français, et l'identifiant d'une micro-région EAWS. */
export type Contour = { massif: boolean; region: string | null };

/** Préfixe d'une micro-région EAWS, puis les zones qu'il désigne. */
const EAWS_ZONES: Array<[string, Zone[]]> = [
  ["ES-CT-L", ["espagne", "catalogne", "aran"]],
  ["IT-21", ["italie", "piemont"]],
  ["IT-23", ["italie", "val-aoste"]],
  ["IT-25", ["italie", "lombardie"]],
  ["IT-32-BZ", ["italie", "sud-tyrol"]],
  ["IT-32-TN", ["italie", "trentin"]],
  ["IT-34", ["italie", "venetie"]],
  ["IT-", ["italie"]],
  ["AT-07", ["autriche", "tyrol"]],
  ["AT-02", ["autriche", "carinthie"]],
];

const inBox = ([west, south, east, north]: Box, { lng, lat }: Point) => lng >= west && lng <= east && lat >= south && lat <= north;

/** Le pays, et ce que les contours disent de la région. L'Andorre passe avant la France, les contours avant les esquisses. */
function countryZones(point: Point, { massif, region }: Contour): Zone[] {
  if (inside(ANDORRA, point)) return ["andorre"];
  const eaws = EAWS_ZONES.find(([prefix]) => region?.startsWith(prefix))?.[1];
  // Sur la crête frontière, deux contours se touchent : un point dans un massif français reste français.
  if (massif && !region?.startsWith("ES-")) return ["france"];
  if (eaws) return eaws;
  if (inside(SWITZERLAND, point)) return ["suisse"];
  if (inside(FRANCE_OUTLINE, point) || inBox(CORSICA, point)) return ["france"];
  if (inside(ITALY, point)) return ["italie"];
  if (inside(AUSTRIA, point)) return ["autriche"];
  return inside(SPAIN_PYRENEES, point) ? ["espagne"] : [];
}

/** Sans contours (`null`), aucune zone : seuls les sites valables partout restent. */
function zonesOf(point: Point, contour: Contour | null): Set<Zone> {
  if (!contour) return new Set();
  const zones = new Set<Zone>(countryZones(point, contour));
  if (zones.size === 0) return zones;
  const within = (zone: keyof typeof AREAS) => inside(AREAS[zone], point);
  const addAreas = (...areas: Array<keyof typeof AREAS>) => areas.filter(within).forEach((area) => zones.add(area));
  if (zones.has("france")) {
    addAreas("savoie", "haute-savoie", "isere", "hautes-alpes", "alpes-hp", "alpes-maritimes", "pyrenees-atlantiques", "hautes-pyrenees", "haute-garonne", "ariege", "pyrenees-orientales", "region-sud", "occitanie");
    if (contour.massif || coverageOf(point).source === "france") zones.add("bra-france");
    if (inBox(FRENCH_ALPS, point)) zones.add("alpes-fr");
    if (point.lng < CORSICA_WEST && (inBox(FRENCH_ALPS, point) || inBox(PYRENEES, point))) zones.add("inrae");
    if (inBox([6.5, 45.2, 7.25, 45.7], point)) zones.add("vanoise");
    if (inBox([5.9, 44.5, 6.65, 45.05], point)) zones.add("ecrins");
    if (inBox([6.5, 43.85, 7.75, 44.45], point)) zones.add("mercantour");
    if (inBox([-0.7, 42.65, 0.25, 43.1], point)) zones.add("parc-pyrenees");
  }
  const regional = () => contour.region !== null && EAWS_ZONES.some(([prefix, [, area]]) => area && contour.region?.startsWith(prefix));
  if (zones.has("italie") && !regional()) addAreas("val-aoste", "piemont", "sud-tyrol", "trentin");
  if (zones.has("autriche") && !regional()) addAreas("tyrol", "carinthie", "vorarlberg", "salzbourg", "haute-autriche", "styrie", "basse-autriche");
  if (zones.has("espagne") && !zones.has("aran")) {
    if (point.lng < -0.72) zones.add("navarre");
    else zones.add(point.lng < 0.75 ? "aragon" : "catalogne");
  }
  if (inBox(MONT_BLANC, point)) zones.add("mont-blanc");
  if (inBox(PYRENEES, point)) zones.add("pyrenees");
  return zones;
}

export function elsewhere(point: Point, contour: Contour | null): ElsewhereGroup[] {
  const zones = zonesOf(point, contour);
  const at = { lat: point.lat.toFixed(2), lng: point.lng.toFixed(2) };
  const sites = ENTRIES.filter(([, site]) => !site.zone || zoneList(site).some((zone) => zones.has(zone)));
  return NEEDS.map((need) => ({
    need,
    links: sites
      .filter(([, site]) => site.need === need)
      .map(([id, site]) => (site.at ? { id, url: site.at(at), sendsPoint: true } : { id, url: site.url, sendsPoint: false })),
  })).filter((group) => group.links.length > 0);
}

/** Les besoins pour lesquels le registre n'a aucun site à ce point. */
export function missingNeeds(groups: ElsewhereGroup[]): Need[] {
  return NEEDS.filter((need) => !groups.some((group) => group.need === need));
}

/** Tout le registre, par besoin, sans point : ce que montre la page des sites. */
export function siteCatalog(): Array<{ need: Need; sites: CatalogSite[] }> {
  return NEEDS.map((need) => ({
    need,
    sites: ENTRIES.filter(([, site]) => site.need === need).map(([id, site]) => ({
      id,
      url: site.url,
      mode: site.mode,
      sendsPoint: Boolean(site.at),
      zones: zoneList(site).map((zone) => ZONES[zone].label),
      countries: countriesOf(id),
    })),
  }));
}
