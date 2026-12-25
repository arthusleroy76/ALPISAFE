/**
 * Recherche de lieux : requêtes et lecture des réponses des deux services branchés.
 * Conditions, quotas et couverture : `docs/sources-et-licences.md`.
 */
export type SearchSource = "ign" | "osm";
export type Place = { id: string; name: string; kind: string; where: string; lng: number; lat: number; zoom: number };

/**
 * Les zones cherchées, chacune par sa demande : l'IGN accepte dix départements au plus, et une seule emprise
 * pour Photon ramènerait tout le sud de la France. L'emprise pyrénéenne comprend l'Andorre.
 * Emprises fixes : la même demande pour tout le monde, aucune position envoyée.
 */
export const SEARCH_AREAS = ["alpes", "pyrenees", "corse"] as const;
export type SearchArea = (typeof SEARCH_AREAS)[number];
/** Les deux massifs, lus aussi par les webcams : la Corse ne concerne que la recherche de lieux. */
export const AREA_BOUNDS = {
  alpes: { west: 4.8, south: 43.4, east: 16.8, north: 48.4 },
  pyrenees: { west: -1.9, south: 42.2, east: 3.3, north: 43.5 },
};
const SEARCH_BOUNDS: Record<SearchArea, typeof AREA_BOUNDS.alpes> = { ...AREA_BOUNDS, corse: { west: 8.5, south: 41.3, east: 9.65, north: 43.1 } };
/** Départements interrogés à l'IGN, par massif. */
const DEPARTMENTS: Record<SearchArea, Record<string, string>> = {
  alpes: {
    "04": "Alpes-de-Haute-Provence", "05": "Hautes-Alpes", "06": "Alpes-Maritimes", "26": "Drôme", "38": "Isère",
    "73": "Savoie", "74": "Haute-Savoie", "83": "Var", "84": "Vaucluse",
  },
  pyrenees: {
    "09": "Ariège", "11": "Aude", "31": "Haute-Garonne", "64": "Pyrénées-Atlantiques", "65": "Hautes-Pyrénées", "66": "Pyrénées-Orientales",
  },
  corse: { "2A": "Corse-du-Sud", "2B": "Haute-Corse" },
};
const DEPARTMENT_NAMES: Record<string, string> = { ...DEPARTMENTS.alpes, ...DEPARTMENTS.pyrenees, ...DEPARTMENTS.corse };

const MIN_QUERY = 3;
const MAX_QUERY = 200;
const MAX_RESULTS = 8;
/** On en demande davantage : certaines réponses sont écartées ou en double. */
const ASKED = 20;

export type QueryProblem = "too-short" | "too-long" | "bad-start";

/** Les règles du service de l'IGN, appliquées aux deux : on évite un envoi voué à l'échec. */
export function checkQuery(raw: string): { query: string; error?: never } | { error: QueryProblem; query?: never } {
  const query = raw.trim().replace(/\s+/g, " ");
  if (query.length < MIN_QUERY) return { error: "too-short" };
  if (query.length > MAX_QUERY) return { error: "too-long" };
  if (!/^[\p{L}\p{N}]/u.test(query)) return { error: "bad-start" };
  return { query };
}

export function searchUrl(source: SearchSource, base: string, query: string, area: SearchArea): string {
  const url = new URL(`${base}${source === "ign" ? "/search" : "/api/"}`);
  const { west, south, east, north } = SEARCH_BOUNDS[area];
  const params: Record<string, string> =
    source === "ign"
      ? { q: query, index: "poi", autocomplete: "0", limit: String(ASKED), depcode: Object.keys(DEPARTMENTS[area]).sort().join(",") }
      : { q: query, limit: String(ASKED), lang: "fr", bbox: [west, south, east, north].join(",") };
  url.search = new URLSearchParams(params).toString();
  return url.toString();
}

/** Types de lieux d'OpenStreetMap, `clé:valeur` ou `clé` seule. */
const OSM_KINDS: Record<string, string> = {
  "natural:peak": "Sommet", "natural:saddle": "Col", mountain_pass: "Col", "natural:ridge": "Crête", "natural:arete": "Arête",
  "natural:valley": "Vallée", "natural:glacier": "Glacier", "natural:water": "Plan d’eau", "natural:spring": "Source",
  "amenity:drinking_water": "Eau potable", waterway: "Cours d’eau", "tourism:alpine_hut": "Refuge", "tourism:wilderness_hut": "Cabane",
  "amenity:shelter": "Abri", "tourism:camp_site": "Camping", "tourism:viewpoint": "Point de vue", "amenity:parking": "Parking",
  "place:city": "Ville", "place:town": "Ville", "place:village": "Village", "place:hamlet": "Hameau", "place:locality": "Lieu-dit",
  "railway:station": "Gare", "railway:halt": "Gare", "railway:stop": "Gare", "highway:bus_stop": "Arrêt de bus",
  "aerialway:station": "Remontée mécanique", boundary: "Territoire",
};
/** Ni des lieux à rejoindre : commerces, bureaux, panneaux. */
const OSM_IGNORED = new Set(["shop", "office", "craft", "information"]);

const ZOOMS: Array<[RegExp, number]> = [
  [/^(sommet|pic|col|refuge|cabane|abri|source|eau potable|point de vue|parking|gare|arrêt|remontée)/i, 14],
  [/^(village|hameau|lieu-dit)/i, 13],
  [/^(commune|ville|lac|plan d’eau|glacier|montagne|crête|arête|vallée)/i, 12],
  [/^(département|région|territoire|epci)/i, 9],
];
const zoomFor = (kind: string) => ZOOMS.find(([pattern]) => pattern.test(kind))?.[1] ?? 13;

const text = (value: unknown): string => {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first.trim() : "";
};
const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const unique = (parts: string[]) => parts.filter((part, i) => part && parts.indexOf(part) === i);

type Described = { name: string; kind: string; where: string };

function describeIgn(properties: Record<string, unknown>): Described | null {
  const name = text(properties.toponym) || text(properties.name);
  const categories = Array.isArray(properties.category) ? properties.category.filter((c): c is string => typeof c === "string") : [];
  const category = (categories[0] === "administratif" ? categories[1] : categories[0]) ?? "lieu";
  const city = text(properties.city);
  const where = unique([city === name ? "" : city, DEPARTMENT_NAMES[text(properties.depcode)] ?? ""]).join(", ");
  return name ? { name, kind: capital(category), where } : null;
}

function describeOsm(properties: Record<string, unknown>): Described | null {
  const name = text(properties.name);
  const key = text(properties.osm_key);
  if (!name || OSM_IGNORED.has(key)) return null;
  const kind = OSM_KINDS[`${key}:${text(properties.osm_value)}`] ?? OSM_KINDS[key] ?? "Lieu";
  const city = text(properties.city);
  const where = unique([city === name ? "" : city, text(properties.county) || text(properties.state), text(properties.country)]).join(", ");
  return { name, kind, where };
}

/** Lève une erreur si la réponse n'a pas la forme attendue ; écarte les lieux inutilisables. */
export function parsePlaces(source: SearchSource, json: unknown): Place[] {
  const features = (json as { features?: unknown } | null)?.features;
  if (!Array.isArray(features)) throw new Error("Réponse de recherche inattendue");
  const places = new Map<string, Place>();
  for (const feature of features) {
    const { geometry, properties } = (feature ?? {}) as { geometry?: { coordinates?: unknown }; properties?: Record<string, unknown> };
    const coordinates = Array.isArray(geometry?.coordinates) ? geometry.coordinates : [];
    const [lng, lat] = coordinates as number[];
    if (!properties || !(Math.abs(lng) <= 180) || !(Math.abs(lat) <= 90)) continue;
    const described = (source === "ign" ? describeIgn : describeOsm)(properties);
    if (!described) continue;
    // Même nom, même type, même secteur : un seul résultat.
    const id = `${described.name}|${described.kind}|${described.where}`;
    if (!places.has(id)) places.set(id, { id, ...described, lng, lat, zoom: zoomFor(described.kind) });
    if (places.size === MAX_RESULTS) break;
  }
  return [...places.values()];
}

const words = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * Réunit les réponses des zones. Les noms qui portent tous les mots cherchés passent devant les à-peu-près
 * (« Vignale » pour « Vignemale ») ; à égalité, les zones alternent et l'ordre de chaque service est gardé.
 */
export function mergePlaces(query: string, lists: Place[][]): Place[] {
  const asked = words(query);
  const matches = (place: Place) => {
    const name = new Set(words(place.name));
    return asked.every((word) => name.has(word));
  };
  const longest = Math.max(0, ...lists.map((list) => list.length));
  const alternated = Array.from({ length: longest }, (_, rank) => lists.flatMap((list) => list.slice(rank, rank + 1))).flat();
  const unique = [...new Map(alternated.map((place) => [place.id, place])).values()];
  return unique.sort((a, b) => Number(matches(b)) - Number(matches(a))).slice(0, MAX_RESULTS);
}
