/**
 * Sentiers balisés d'OpenStreetMap, lus par Overpass. Données sous ODbL.
 * Les chemins d'une relation arrivent en vrac : on les recolle, puis on les découpe sur la zone cherchée.
 */
import { haversineM } from "@/shared/trace/stats";
import { CLIP_MARGIN_M, widen, type Bbox } from "@/shared/geo/geo";
import { LICENCE_URLS } from "@/shared/validation/links";
import type { RouteActivity, RouteDetails, RouteSummary } from "./c2c";
import { boxOf, isDay, number, object, text, type Position } from "@/shared/validation/read";

/** Un trou plus grand ouvre un nouveau segment. */
export const GAP_M = 20;

const SITE = "https://www.openstreetmap.org";
const round = (degrees: number) => Number(degrees.toFixed(5));
/** Overpass attend (sud, ouest, nord, est). */
const overpassBox = ([west, south, east, north]: Bbox) => [south, west, north, east].map(round).join(",");

/** Chemins seuls, hors relation : via ferrata et ski de randonnée. */
const OSM_WAYS: Partial<Record<RouteActivity | "", string[]>> = {
  "": ['"highway"="via_ferrata"', '"piste:type"="skitour"'], "via-ferrata": ['"highway"="via_ferrata"'], ski: ['"piste:type"="skitour"'],
};
/** Sentiers balisés pour la randonnée, circuits VTT pour le VTT, les deux pour « toutes ». */
const OSM_ROUTES: Partial<Record<RouteActivity | "", string>> = { "": "hiking|foot|mtb", randonnee: "hiking|foot", vtt: "mtb" };
export const osmSearches = (activity: RouteActivity | "") => activity in OSM_ROUTES || activity in OSM_WAYS;
/** Ce que la réponse doit porter pour n'être pas un hors délai : des relations, ou seulement des chemins. */
export const osmWanted = (activity: RouteActivity | "") => (activity in OSM_ROUTES ? ("relation" as const) : ("way" as const));

export function overpassListQuery(area: Bbox, activity: RouteActivity | "") {
  const box = overpassBox(area);
  const routes = OSM_ROUTES[activity];
  const ways = OSM_WAYS[activity];
  return [
    "[out:json][timeout:25];",
    routes ? `relation["type"="route"]["route"~"^(${routes})$"](${box});out tags bb 50;` : "",
    // La géométrie entière des chemins : leur longueur se calcule, et la fiche n'en annonce aucune.
    ways ? `(${ways.map((filter) => `way[${filter}](${box});`).join("")});out body geom 100;` : "",
  ].join("");
}

const isMtb = (tags: Record<string, unknown>) => text(tags.route) === "mtb";

/** La relation (ordre des chemins), puis seulement ses chemins dans la zone élargie : le GR 54 en compte 462. */
export const overpassRouteQuery = (id: number, area: Bbox, way = false) =>
  way ? `[out:json][timeout:25];way(${id});out meta geom;` : `[out:json][timeout:25];relation(${id});out meta;way(r)(${overpassBox(widen(area, CLIP_MARGIN_M))});out geom;`;

export const overpassUrl = (base: string, query: string) => `${base}?${new URLSearchParams({ data: query })}`;

/** « GR 54 · Tour de l'Oisans et Écrins » : la réf, puis le nom. */
const nameOf = (tags: Record<string, unknown>) => [text(tags.ref), text(tags.name)].filter(Boolean).join(" · ");

/** La balise `distance`, en kilomètres par convention ; toute autre écriture est laissée de côté. */
function announced(value: unknown): { lengthM?: number; lengthFrom?: "source" } {
  const km = Number(/^(\d+(?:\.\d+)?)(?: ?km)?$/.exec(text(value).trim())?.[1]);
  return km > 0 ? { lengthM: km * 1000, lengthFrom: "source" } : {};
}

function summaryOf(id: number, name: string, bbox: Bbox | null, mtb: boolean): RouteSummary {
  return { source: "osm", id, name, activities: [mtb ? "mountain_biking" : "hiking"], grades: [], heightDiffUp: null, elevationMax: null, hasGeometry: true, bbox, at: null };
}

function readBounds(value: unknown): Bbox | null {
  const b = object(value);
  const [south, west, north, east] = [number(b.minlat), number(b.minlon), number(b.maxlat), number(b.maxlon)];
  return south === null || west === null || north === null || east === null ? null : [west, south, east, north];
}

/**
 * Overpass qui dépasse son délai répond quand même 200, avec une `remark` et une réponse vide ou tronquée.
 * Ce n'est pas une zone sans sentier : c'est un service occupé. `wanted` : ce que la demande devait rapporter.
 */
export function overpassTimedOut(json: unknown, wanted: "relation" | "way"): boolean {
  const { remark, elements } = object(json);
  const said = text(remark);
  if (!said) return false;
  if (said.startsWith("runtime error")) return true;
  return !Array.isArray(elements) || !elements.some((element) => object(element).type === wanted);
}

/** `null` : réponse illisible, à ne pas confondre avec une zone sans sentier. */
export function parseOverpassList(json: unknown): RouteSummary[] | null {
  const elements = object(json).elements;
  if (!Array.isArray(elements)) return null;
  return elements.flatMap((raw) => {
    const element = object(raw);
    const id = number(element.id);
    const tags = object(element.tags);
    const name = nameOf(tags);
    if (element.type !== "relation" || id === null || !name) return [];
    return [{ ...summaryOf(id, name, readBounds(element.bounds), isMtb(tags)), ...announced(tags.distance) }];
  });
}

function same(a: Position, b: Position) {
  return a.lat === b.lat && a.lon === b.lon;
}

/** Recolle les chemins dans l'ordre de la relation. `gaps` : un trou entre deux chemins qui sont bien là. */
function join(order: number[], ways: Map<number, Position[]>, gapM: number): { segments: Position[][]; gaps: boolean } {
  const segments: Position[][] = [];
  let current: Position[] | null = null;
  let gaps = false;
  for (const id of order) {
    const way = ways.get(id);
    if (!way || !way.length) {
      current = null;
      continue;
    }
    if (current) {
      const end = current[current.length - 1];
      const forward = haversineM(end, way[0]);
      const backward = haversineM(end, way[way.length - 1]);
      if (Math.min(forward, backward) <= gapM) {
        const next = backward < forward ? [...way].reverse() : way;
        current.push(...(same(end, next[0]) ? next.slice(1) : next));
        continue;
      }
      gaps = true;
    }
    current = [...way];
    segments.push(current);
  }
  return { segments, gaps };
}

/** Un chemin absent de la carte (hors zone) coupe le segment, comme un trou de plus de `gapM`. */
export function stitch(order: number[], ways: Map<number, Position[]>, gapM = GAP_M): Position[][] {
  return join(order, ways, gapM).segments;
}

const inside = (p: Position, [west, south, east, north]: Bbox) => p.lon >= west && p.lon <= east && p.lat >= south && p.lat <= north;

/** Ne garde que les suites de points dans la boîte ; aucun point n'est inventé sur le bord. */
export function clip(segments: Position[][], box: Bbox): { segments: Position[][]; cut: boolean } {
  const kept: Position[][] = [];
  let cut = false;
  for (const segment of segments) {
    let run: Position[] = [];
    const close = () => {
      if (run.length >= 2) kept.push(run);
      run = [];
    };
    for (const point of segment) {
      if (inside(point, box)) run.push(point);
      else {
        cut = true;
        close();
      }
    }
    close();
  }
  return { segments: kept, cut };
}

function readGeometry(value: unknown): Position[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw) => {
    const [lat, lon] = [number(object(raw).lat), number(object(raw).lon)];
    return lat === null || lon === null ? [] : [{ lat, lon }];
  });
}

export function parseOverpassRoute(json: unknown, area: Bbox): (RouteDetails & { cut: boolean; gaps: boolean }) | null {
  const elements = object(json).elements;
  if (!Array.isArray(elements)) return null;
  const relation = elements.map(object).find((e) => e.type === "relation");
  const id = number(relation?.id);
  if (!relation || id === null) return null;

  const members = Array.isArray(relation.members) ? relation.members.map(object) : [];
  const order = members.flatMap((m) => (m.type === "way" && number(m.ref) !== null ? [m.ref as number] : []));
  const ways = new Map<number, Position[]>();
  for (const element of elements.map(object)) {
    const wayId = number(element.id);
    const points = readGeometry(element.geometry);
    if (element.type === "way" && wayId !== null && points.length) ways.set(wayId, points);
  }

  const stitched = join(order, ways, GAP_M);
  const clipped = clip(stitched.segments, widen(area, CLIP_MARGIN_M));
  const missing = order.some((wayId) => !ways.has(wayId));
  const pageUrl = `${SITE}/relation/${id}`;
  const day = text(relation.timestamp).slice(0, 10);
  const tags = object(relation.tags);
  const name = nameOf(tags) || `Relation OpenStreetMap n° ${id}`;
  return {
    ...summaryOf(id, name, boxOf(clipped.segments), isMtb(tags)),
    ...announced(tags.distance),
    hasGeometry: clipped.segments.length > 0,
    modified: isDay(day) ? day : null,
    pageUrl,
    licence: { name: "ODbL", url: LICENCE_URLS.osm, attributionUrl: pageUrl },
    links: [{ label: "Waymarked Trails", url: `https://${isMtb(tags) ? "mtb" : "hiking"}.waymarkedtrails.org/#route?id=${id}` }],
    segments: clipped.segments,
    cut: clipped.cut || missing,
    gaps: stitched.gaps,
  };
}
