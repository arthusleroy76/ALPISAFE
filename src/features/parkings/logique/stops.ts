/**
 * Arrêts de transport déclarés dans OpenStreetMap (ODbL), lus par Overpass à la demande.
 * OpenStreetMap ne donne pas d'horaires : un arrêt dessiné ne dit pas qu'un véhicule passe.
 */
import { PARKING_RADIUS_M, type LatLng } from "@/features/parkings/logique/parkings";
import { number, object, text } from "@/shared/validation/read";
import { haversineM } from "@/shared/trace/stats";

export const STOPS_SHOWN = 20;
/** Sous ce nom et ce type, deux points aussi proches sont les deux côtés d'une route ou un doublon. */
const SAME_STOP_M = 200;
/** Un point sans nom collé à un arrêt du même type est son quai. */
const SAME_PLATFORM_M = 30;
/** Les seules relations lues comme des lignes : un sentier qui passe par une gare n'en est pas une. */
const LINE_ROUTES = "bus|trolleybus|share_taxi|train|light_rail|tram|funicular|ferry";

export type StopKind = "station" | "halt" | "bus_station" | "lift" | "tram" | "ferry" | "bus";

export type LinePage = { lines: string[]; url: string };

export type Stop = LatLng & {
  /** Toutes les positions réunies sous cet arrêt (deux côtés d'une route), la plus proche d'abord. */
  positions: LatLng[];
  id: number;
  type: "node" | "way" | "relation";
  kind: StopKind;
  name: string | null;
  /** À vol d'oiseau, depuis le point cherché. */
  distanceM: number;
  lines: string[];
  networks: string[];
  operators: string[];
  website: string | null;
  /** Fiches de ligne déclarées sur les relations qui desservent l'arrêt. */
  pages: LinePage[];
  modified: string | null;
};

/** En ville, les arrêts de bus rempliraient la liste : à Grenoble, la gare n'arrive qu'au 44e rang. */
const ALWAYS_LISTED: StopKind[] = ["station", "halt", "bus_station"];

/** Les gares d'abord, complétées par les arrêts les plus proches, le tout dans l'ordre reçu (par distance). */
export function listedStops(stops: Stop[]) {
  const isMain = ({ kind }: Stop) => ALWAYS_LISTED.includes(kind);
  const listed = new Set([...stops.filter(isMain), ...stops.filter((stop) => !isMain(stop))].slice(0, STOPS_SHOWN));
  return stops.filter((stop) => listed.has(stop));
}

/**
 * Une seule requête : les arrêts, puis pour chaque ligne ses étiquettes et les identifiants des arrêts trouvés
 * qu'elle dessert. Demander les membres entiers des lignes pèserait vingt fois plus (2,2 Mo à Chamonix).
 */
export const stopsQuery = ({ lat, lng }: LatLng) => {
  const around = `around:${PARKING_RADIUS_M},${Number(lat.toFixed(4))},${Number(lng.toFixed(4))}`;
  const stops = [
    `node(${around})["highway"="bus_stop"]`,
    `nwr(${around})["public_transport"="platform"]["bus"="yes"]`,
    `nwr(${around})["amenity"="bus_station"]`,
    `nwr(${around})["railway"~"^(station|halt)$"]`,
    `nwr(${around})["aerialway"="station"]`,
    `nwr(${around})["railway"="tram_stop"]`,
    `nwr(${around})["amenity"="ferry_terminal"]`,
  ].join(";");
  const lines = `["type"="route"]["route"~"^(${LINE_ROUTES})$"]`;
  return `[out:json][timeout:25];(${stops};)->.stops;.stops out meta center;(rel(bn.stops)${lines};rel(bw.stops)${lines};)->.lines;foreach.lines->.line(.line out tags;(node.stops(r.line);way.stops(r.line););out ids;);`;
};

const KINDS: Array<[StopKind, (tags: Record<string, unknown>) => boolean]> = [
  ["station", (tags) => tags.railway === "station"],
  ["halt", (tags) => tags.railway === "halt"],
  ["bus_station", (tags) => tags.amenity === "bus_station"],
  ["lift", (tags) => tags.aerialway === "station"],
  ["tram", (tags) => tags.railway === "tram_stop"],
  ["ferry", (tags) => tags.amenity === "ferry_terminal"],
  ["bus", (tags) => tags.highway === "bus_stop" || (tags.public_transport === "platform" && tags.bus === "yes")],
];

const list = (value: unknown) => text(value).split(";").map((part) => part.trim()).filter(Boolean);
const distinct = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
/** Une clé peut porter plusieurs adresses (« a ; b ») : toutes celles en http(s), clé par clé. */
const webAddresses = (...values: unknown[]) => values.flatMap(list).filter((value) => /^https?:\/\/\S+$/i.test(value));
const webAddress = (...values: unknown[]) => webAddresses(...values)[0] ?? null;
/** Saison écrite dans un nom de fichier : « 2024_25 », « 2025_2026 », « 2025-26 ». */
const SEASON = /(?<!\d)20(\d\d)[-_](?:20)?(\d\d)(?!\d)/g;

/** Une saison de deux années est tenue pour finie après le 31 août de la seconde, fin des horaires scolaires. */
function pastSeason(path: string, today: string) {
  const name = path.split("/").filter(Boolean).at(-1) ?? "";
  return [...name.replace(/%20/g, " ").matchAll(SEASON)].some(([, first, second]) => Number(second) === Number(first) + 1 && today > `20${second}-08-31`);
}

const staleFile = (value: string, today: string) => {
  try {
    return pastSeason(new URL(value).pathname, today);
  } catch {
    return true;
  }
};

/** Une adresse réduite au domaine n'est pas la fiche d'une ligne : le site déclaré la couvre. */
function linePage(value: string, today: string) {
  try {
    const { pathname, search, hash } = new URL(value);
    return (pathname !== "/" || search !== "" || hash !== "") && !pastSeason(pathname, today);
  } catch {
    return false;
  }
}

const key = (element: Record<string, unknown>) => `${text(element.type)}/${number(element.id)}`;

function readStop(element: Record<string, unknown>, from: LatLng): Stop[] {
  const tags = object(element.tags);
  const { type } = element;
  const id = number(element.id);
  if ((type !== "node" && type !== "way" && type !== "relation") || id === null) return [];
  const position = object(type === "node" ? element : element.center);
  const lat = number(position.lat);
  const lng = number(position.lon);
  const kind = KINDS.find(([, matches]) => matches(tags))?.[0];
  if (!kind || lat === null || lng === null || ["private", "no"].includes(text(tags.access)) || tags.station === "miniature") return [];
  const day = text(element.timestamp).slice(0, 10);
  return [{
    id, type, kind, lat, lng,
    positions: [{ lat, lng }],
    name: text(tags.name) || null,
    distanceM: haversineM({ lat: from.lat, lon: from.lng }, { lat, lon: lng }),
    lines: list(tags.route_ref),
    networks: list(tags.network),
    operators: list(tags.operator),
    website: webAddress(tags["operator:website"], tags["network:website"], tags.website, tags["contact:website"]),
    pages: [],
    modified: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null,
  }];
}

/** `opening_hours` d'une ligne n'est pas repris : il porte souvent des heures de passage. */
function addLine(stop: Stop, tags: Record<string, unknown>, today: string) {
  const label = text(tags.ref) || text(tags.name);
  if (label) stop.lines.push(label);
  stop.networks.push(...list(tags.network));
  stop.operators.push(...list(tags.operator));
  stop.website ??= webAddresses(tags["operator:website"], tags["network:website"], tags.website).find((value) => !staleFile(value, today)) ?? null;
  const url = [webAddress(tags.url), webAddress(tags.website)].find((value) => value !== null && linePage(value, today));
  if (label && url) stop.pages.push({ lines: [label], url });
}

const sameStop = (kept: Stop, other: Stop) => {
  if (kept.kind !== other.kind) return false;
  const apart = haversineM({ lat: kept.lat, lon: kept.lng }, { lat: other.lat, lon: other.lng });
  return kept.name === other.name && kept.name !== null ? apart <= SAME_STOP_M : (kept.name === null || other.name === null) && apart <= SAME_PLATFORM_M;
};

/** Une page partagée nomme toutes ses lignes. */
const byAddress = (pages: LinePage[]) =>
  [...new Set(pages.map((page) => page.url))]
    .map((url) => ({ url, lines: distinct(pages.filter((page) => page.url === url).flatMap((page) => page.lines)) }))
    .sort((a, b) => a.lines[0].localeCompare(b.lines[0], "fr", { numeric: true }));

/** `null` : réponse illisible, à ne pas confondre avec un secteur sans arrêt. `today` (AAAA-MM-JJ) écarte les fiches d'une saison finie. */
export function parseStops(json: unknown, from: LatLng, today: string): Stop[] | null {
  const { elements } = object(json);
  if (!Array.isArray(elements)) return null;
  const stops = new Map<string, Stop>();
  let line: Record<string, unknown> | null = null;
  // Les arrêts viennent d'abord ; puis chaque ligne, suivie des identifiants (sans étiquettes) qu'elle dessert.
  for (const raw of elements) {
    const element = object(raw);
    const tags = object(element.tags);
    if (tags.type === "route") line = tags;
    else if (element.tags === undefined) {
      const stop = stops.get(key(element));
      if (stop && line) addLine(stop, line, today);
    } else {
      for (const stop of readStop(element, from)) stops.set(key(element), stop);
    }
  }
  const merged: Stop[] = [];
  for (const stop of [...stops.values()].sort((a, b) => a.distanceM - b.distanceM)) {
    const kept = merged.find((candidate) => sameStop(candidate, stop));
    if (!kept) merged.push(stop);
    else {
      kept.name ??= stop.name;
      kept.website ??= stop.website;
      kept.lines.push(...stop.lines);
      kept.networks.push(...stop.networks);
      kept.operators.push(...stop.operators);
      kept.pages.push(...stop.pages);
      kept.positions.push(...stop.positions);
    }
  }
  return merged.map((stop) => ({ ...stop, lines: distinct(stop.lines), networks: distinct(stop.networks), operators: distinct(stop.operators), pages: byAddress(stop.pages) }));
}
