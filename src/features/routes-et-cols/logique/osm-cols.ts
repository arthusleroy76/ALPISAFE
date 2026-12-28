/**
 * Restrictions saisonnières qu'OpenStreetMap déclare sur les cols et les routes : la saisie d'un contributeur,
 * jamais l'état du jour. Une route sans étiquette peut fermer l'hiver (le Port de Larrau n'en porte pas).
 * Lues dans un fichier préparé par `scripts/cols-osm.mjs` ; la recherche se fait sur l'appareil.
 */
import { distanceM, RADIUS_KM, type LatLng } from "@/features/routes-et-cols/logique/events";
import { object, text } from "@/shared/validation/read";

export const COLS_FILE = "/data/cols/cols-osm.json";

export type Declaration = { key: string; value: string };
/** `id` : objet OpenStreetMap, « n… » pour un col, « w… » pour un tronçon. */
export type Packed = [id: string, pass: string | null, ele: string | null, roads: string[], declarations: [string, string][], points: [number, number][], fromNearby?: 1];
export type ColsFile = { osm: string; prepared: string; entries: Packed[] };
export type ColEntry = { id: string; pass: string | null; ele: string | null; roads: string[]; declarations: Declaration[]; distanceM: number; fromNearby: boolean; count: number };
export type Month = { month: number; day?: number };
export type Reading = { kind: "months"; from: Month; to: Month } | { kind: "winter" } | { kind: "seasonal" } | { kind: "unploughed" };

export const MONTH_NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RANGE = /^no\s*@\s*\(?\s*([a-z]{3})(?:\s+(\d{1,2}))?\s*-\s*([a-z]{3})(?:\s+(\d{1,2}))?\s*\)?$/i;
const NEIGHBOURS = ["suisse", "italie", "autriche", "espagne", "andorre"];
const OLD_MS = 365 * 86_400_000;
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** D'une même route, ou sans nom ni numéro : des tronçons plus proches que ça ne font qu'une ligne. */
const SAME_ROAD_M = 5000;

/** Côté français, la BD TOPO suffit. `areas` porte 2 km de marge : un col frontière n'est pas « seulement en France ». */
export const onlyFrance = (areas: string[]) => areas.includes("france") && !areas.some((area) => NEIGHBOURS.includes(area));

/** Choix d'AlpiSafe : au-delà de 12 mois, l'écran dit que le fichier est ancien. */
export const isOldBase = (dataDate: string, now: number) => now - Date.parse(dataDate) > OLD_MS;

function monthOf(name: string, day: string | undefined): Month | null {
  const month = MONTH_NAMES.indexOf(name.toLowerCase()) + 1;
  if (!month) return null;
  if (!day) return { month };
  return Number(day) >= 1 && Number(day) <= MONTH_DAYS[month - 1] ? { month, day: Number(day) } : null;
}

/** `null` : forme non comprise, à montrer telle quelle. */
export function readDeclaration(key: string, value: string): Reading | null {
  if (key === "winter_service" || key === "snowplowing") return value === "no" ? { kind: "unploughed" } : null;
  if (key === "seasonal") return value === "yes" ? { kind: "seasonal" } : null;
  if (key.endsWith(":winter")) return value === "no" ? { kind: "winter" } : null;
  if (/^no\s*@\s*(winter|\(\s*winter\s*\))$/i.test(value)) return { kind: "winter" };
  const [, first, firstDay, last, lastDay] = MONTH_RANGE.exec(value.trim()) ?? [];
  const from = first ? monthOf(first, firstDay) : null;
  const to = last ? monthOf(last, lastDay) : null;
  // Un jour d'un seul côté donnerait une phrase fausse : le texte brut est montré.
  return from && to && !from.day === !to.day ? { kind: "months", from, to } : null;
}

const strings = (value: unknown) => Array.isArray(value) && value.every((item) => typeof item === "string");
const pairs = (value: unknown, type: "string" | "number") =>
  Array.isArray(value) && value.length > 0 && value.every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every((item) => typeof item === type));

const isEntry = (raw: unknown): raw is Packed =>
  Array.isArray(raw) && typeof raw[0] === "string" && strings(raw[3]) && pairs(raw[4], "string") && pairs(raw[5], "number");

/** `null` : fichier illisible. */
export function readColsFile(json: unknown): ColsFile | null {
  const { osm, prepared, entries } = object(json);
  if (!text(osm) || Number.isNaN(Date.parse(text(osm))) || !Array.isArray(entries) || !entries.every(isEntry)) return null;
  return { osm: text(osm), prepared: text(prepared), entries };
}

/** « 11 » et « 11 Sustenstrasse » sont la même route. */
export const roadNames = (names: string[]) => [...new Set(names)].filter((road, _, all) => !all.some((other) => other.startsWith(`${road} `)));

/** Numéros (aucun pour une route sans nom ni numéro) et déclarations ; `null` : col ou route nommée sans numéro, jamais réunis. */
const roadKey = ({ pass, roads, declarations }: ColEntry) =>
  pass === null && roads.every((road) => /^\S*\d/.test(road))
    ? JSON.stringify([[...new Set(roads.map((road) => road.split(" ")[0]))].sort(), declarations])
    : null;

/** Les plus proches d'abord, à moins du rayon de recherche ; les tronçons voisins d'une même clé, de proche en proche, ne font qu'une ligne. */
export function colsNear(file: ColsFile, from: LatLng): ColEntry[] {
  const near = file.entries
    .flatMap(([id, pass, ele, roads, declared, points, fromNearby]) => {
      const at = points.map(([lat, lng]) => ({ lat, lng }));
      const distance = Math.min(...at.map((point) => distanceM(from, point)));
      if (distance > RADIUS_KM * 1000) return [];
      const entry: ColEntry = { id, pass, ele, roads, declarations: declared.map(([key, value]) => ({ key, value })), distanceM: distance, fromNearby: fromNearby === 1, count: 1 };
      return [{ entry, at }];
    })
    .sort((a, b) => a.entry.distanceM - b.entry.distanceM);
  const kept: (typeof near)[number][] = [];
  for (const one of near) {
    const key = roadKey(one.entry);
    const touches = (other: (typeof near)[number]) => other.at.some((a) => one.at.some((b) => distanceM(a, b) < SAME_ROAD_M));
    const [same, ...linked] = key === null ? [] : kept.filter((other) => roadKey(other.entry) === key && touches(other));
    if (!same) {
      kept.push(one);
      continue;
    }
    // Ce tronçon peut relier deux lignes jusque-là séparées.
    for (const other of [...linked, one]) {
      same.entry.roads = roadNames([...same.entry.roads, ...other.entry.roads]);
      same.entry.count += other.entry.count;
      same.at.push(...other.at);
    }
    for (const other of linked) kept.splice(kept.indexOf(other), 1);
  }
  return kept.map(({ entry }) => entry);
}
