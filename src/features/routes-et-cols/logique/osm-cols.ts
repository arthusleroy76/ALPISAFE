/**
 * Restrictions saisonnières qu'OpenStreetMap déclare sur les cols et les routes : la saisie d'un contributeur,
 * jamais l'état du jour. Une route sans étiquette peut fermer l'hiver (le Port de Larrau n'en porte pas).
 */
import { distanceM, RADIUS_KM, type LatLng } from "@/features/routes-et-cols/logique/events";
import { number, object, text } from "@/shared/validation/read";

export type Declaration = { key: string; value: string };
export type ColEntry = { id: number; point: LatLng; pass: string | null; ele: string | null; roads: string[]; declarations: Declaration[]; distanceM: number };
export type Cols = { list: ColEntry[]; dataDate: string | null };
export type Month = { month: number; day?: number };
export type Reading = { kind: "months"; from: Month; to: Month } | { kind: "winter" } | { kind: "seasonal" };

const MODES = ["access", "motor_vehicle", "vehicle", "motorcar"];
const KEYS = [...MODES.map((mode) => `${mode}:conditional`), ...MODES.map((mode) => `${mode}:winter`), "seasonal"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** Une condition d'horaire ou de poids n'est pas saisonnière. */
const SEASONAL = new RegExp(`winter|summer|snow|season|\\b(${MONTHS.join("|")})\\b`, "i");
const MONTH_RANGE = /^no\s*@\s*\(?\s*([a-z]{3})(?:\s+(\d{1,2}))?\s*-\s*([a-z]{3})(?:\s+(\d{1,2}))?\s*\)?$/i;

const round = (degrees: number) => Number(degrees.toFixed(2));

/**
 * Seul un rectangle autour d'un point arrondi à environ 1 km part à Overpass. Les filtres de clé sont appliqués à
 * l'ensemble des routes déjà sélectionnées : un balayage par clé dépasse le temps accordé.
 */
export function colsQuery({ lat, lng }: LatLng) {
  const dLat = RADIUS_KM / 111;
  const dLng = dLat / Math.cos((round(lat) * Math.PI) / 180);
  const box = [round(lat) - dLat, round(lng) - dLng, round(lat) + dLat, round(lng) + dLng].map((value) => value.toFixed(2)).join(",");
  const tagged = (set: string) => KEYS.map((key) => `${set}["${key}"];`).join("");
  return `[out:json][timeout:25][bbox:${box}];way["highway"~"^(trunk|primary|secondary|tertiary|unclassified)$"]->.r;(${tagged("way.r")})->.w;.w out tags center;node["mountain_pass"="yes"]->.m;node.m(w.r)->.on;(node.on(around.w:1500);${tagged("node.m")})->.p;foreach.p->.one(.one out;way.w(around.one:1500);out ids;);`;
}

function isSeasonal({ key, value }: Declaration) {
  if (key.endsWith(":conditional")) return SEASONAL.test(value);
  return value !== (key === "seasonal" ? "no" : "yes");
}

const declarations = (tags: Record<string, unknown>) =>
  KEYS.flatMap((key) => (text(tags[key]) ? [{ key, value: text(tags[key]) }] : [])).filter(isSeasonal);

function monthOf(name: string, day: string | undefined): Month | null {
  const month = MONTHS.indexOf(name.toLowerCase()) + 1;
  if (!month) return null;
  return day ? { month, day: Number(day) } : { month };
}

/** `null` : forme non comprise, à montrer telle quelle. */
export function readDeclaration(key: string, value: string): Reading | null {
  if (key === "seasonal") return value === "yes" ? { kind: "seasonal" } : null;
  if (key.endsWith(":winter")) return value === "no" ? { kind: "winter" } : null;
  if (/^no\s*@\s*(winter|\(\s*winter\s*\))$/i.test(value)) return { kind: "winter" };
  const [, first, firstDay, last, lastDay] = MONTH_RANGE.exec(value.trim()) ?? [];
  const from = first ? monthOf(first, firstDay) : null;
  const to = last ? monthOf(last, lastDay) : null;
  return from && to ? { kind: "months", from, to } : null;
}

const roadName = (tags: Record<string, unknown>) => [text(tags.ref), text(tags.name)].filter(Boolean).join(" ") || null;
const unique = <T>(list: T[], key: (item: T) => string) => [...new Map(list.map((item) => [key(item), item])).values()];

type Way = { id: number; point: LatLng; road: string | null; ref: string; declarations: Declaration[] };
type Pass = { id: number; point: LatLng; name: string | null; ele: string | null; own: Declaration[]; ways: Way[] };

const NEIGHBOURS = ["suisse", "italie", "autriche", "espagne", "andorre"];

/**
 * Côté français, la BD TOPO est lue à part. `areas` : les zones administratives de chaque entrée (2 km de marge,
 * un col frontière reste) ; `null` si les limites n'ont pas chargé, et tout est alors gardé.
 */
export const outsideFrance = (list: ColEntry[], areas: string[][] | null) =>
  list.filter((_, index) => !areas?.[index].includes("france") || areas[index].some((area) => NEIGHBOURS.includes(area)));

/**
 * La réponse liste les tronçons avec leur centre, puis chaque col suivi des identifiants de ses tronçons voisins.
 * `null` : réponse illisible.
 */
export function parseCols(json: unknown, from: LatLng): Cols | null {
  const { elements, osm3s } = object(json);
  if (!Array.isArray(elements)) return null;
  const ways = new Map<number, Way>();
  const passes: Pass[] = [];
  for (const raw of elements) {
    const element = object(raw);
    const id = number(element.id);
    if (id === null) continue;
    const tags = object(element.tags);
    if (element.type === "node") {
      const lat = number(element.lat);
      const lng = number(element.lon);
      if (lat !== null && lng !== null) passes.push({ id, point: { lat, lng }, name: text(tags.name) || null, ele: text(tags.ele) || null, own: declarations(tags), ways: [] });
    } else if (element.tags === undefined) {
      const way = ways.get(id);
      if (way) passes.at(-1)?.ways.push(way);
    } else {
      const center = object(element.center);
      const lat = number(center.lat);
      const lng = number(center.lon);
      const declared = declarations(tags);
      if (lat !== null && lng !== null && declared.length) ways.set(id, { id, point: { lat, lng }, road: roadName(tags), ref: text(tags.ref) || text(tags.name), declarations: declared });
    }
  }

  const entry = (id: number, pass: string | null, ele: string | null, point: LatLng, own: Declaration[], members: Way[]): ColEntry[] => {
    const distance = distanceM(from, point);
    const declared = unique([...own, ...members.flatMap((way) => way.declarations)], ({ key, value }) => `${key}=${value}`);
    if (!declared.length || distance > RADIUS_KM * 1000) return [];
    const named = [...new Set(members.flatMap((way) => way.road ?? []))];
    // « 11 » et « 11 Sustenstrasse » sont la même route.
    const roads = named.filter((road) => !named.some((other) => other.startsWith(`${road} `)));
    return [{ id, point, pass, ele, roads, declarations: declared, distanceM: distance }];
  };

  const onPass = new Set(passes.flatMap((pass) => pass.ways.map((way) => way.id)));
  const alone = new Map<string, Way[]>();
  for (const way of [...ways.values()].filter((one) => !onPass.has(one.id))) {
    const key = way.ref || String(way.id);
    alone.set(key, [...(alone.get(key) ?? []), way]);
  }
  const list = [
    ...passes.flatMap((pass) => entry(pass.id, pass.name ?? "Col sans nom", pass.ele, pass.point, pass.own, pass.ways)),
    ...[...alone.values()].flatMap((members) => {
      const nearest = members.reduce((best, way) => (distanceM(from, way.point) < distanceM(from, best.point) ? way : best));
      return entry(nearest.id, null, null, nearest.point, [], members);
    }),
  ].sort((a, b) => a.distanceM - b.distanceM);
  return { list, dataDate: text(object(osm3s).timestamp_osm_base) || null };
}
