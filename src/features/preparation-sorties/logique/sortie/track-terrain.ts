/**
 * Ce que la trace traverse : portions raides lues sur le relief, contours de glacier. Calculs purs, sans réseau.
 * Sous la trace seulement : rien sur les pentes au-dessus ou autour, ni sur les crevasses.
 */
import { densify } from "@/features/carte/relief/dem";
import type { Aspect } from "@/features/carte/relief/aspect";
import { pointInPolygon } from "@/features/climat-glaciers/glacier-changes";
import { terrainAt } from "@/features/meteo-avalanches/avalanches/logique/crossing";
import { STEEP_SLOPE, type BorderCountry, type CrossedGlacier, type GlacierSourceId, type SteepPortion, type TrackSpan } from "@/features/preparation-sorties/logique/parcours/terrain";
import { haversineM } from "@/shared/trace/stats";

export type LatLon = { lat: number; lon: number };
export type SampleAt = (at: LatLon) => number | null;
/** `atM` : distance depuis le départ, sans les coupures entre segments. */
export type TrackPoint = LatLon & { atM: number; segment: number };

/** Une pente raide se lit sur environ 20 m : au-delà, un couloir court tombe entre deux points. */
const STEP_M = 20;
const MAX_POINTS = 6000;
/** Au-delà de 120 km, le pas s'élargit ; le pas utilisé est dit à l'écran. */
export const terrainStep = (totalM: number) => Math.max(STEP_M, Math.ceil(totalM / MAX_POINTS));

/** La mesure des `atM` d'une lecture : segments d'au moins deux points, et le pas tiré de leur longueur. */
export function measureTrack(segments: Array<{ points: LatLon[] }>): { lines: LatLon[][]; stepM: number } {
  const lines = segments.map((segment) => segment.points.map(({ lat, lon }) => ({ lat, lon }))).filter((line) => line.length > 1);
  const total = lines.reduce((sum, line) => sum + line.slice(1).reduce((m, point, i) => m + haversineM(line[i], point), 0), 0);
  return { lines, stepM: terrainStep(total) };
}

export function sampleTrack(segments: LatLon[][], stepM: number): TrackPoint[] {
  let atM = 0;
  return segments.flatMap((segment, index) => {
    const dense = densify(segment, stepM);
    return dense.map((point, i) => {
      if (i > 0) atM += haversineM(dense[i - 1], point);
      return { lat: point.lat, lon: point.lon, atM, segment: index };
    });
  });
}

/**
 * Suites de points retenus (`values` défini) dans un même segment. Un trou plus court que deux pas les réunit,
 * sauf si le relief y manque (`null`) : on ne recolle pas par-dessus ce qui n'a pas été lu.
 */
function runs<T>(points: TrackPoint[], values: Array<T | null | undefined>, stepM: number): Array<{ from: TrackPoint; to: TrackPoint; values: T[] }> {
  const found: Array<{ from: TrackPoint; to: TrackPoint; values: T[] }> = [];
  let unread = false;
  points.forEach((point, i) => {
    const value = values[i];
    if (value === null) unread = true;
    if (value === null || value === undefined) return;
    const run = found.at(-1);
    const next = values[i - 1] !== undefined && values[i - 1] !== null;
    // Marge d'un demi-mètre : deux points distants d'exactement deux pas ne doivent pas dépendre des arrondis.
    if (run && run.to.segment === point.segment && !unread && (next || point.atM - run.to.atM <= 2 * stepM + 0.5)) {
      run.to = point;
      run.values.push(value);
    } else found.push({ from: point, to: point, values: [value] });
    unread = false;
  });
  return found;
}

/** La longueur de trace qu'un point représente : la moitié de la distance à chacun de ses voisins. */
function share(points: TrackPoint[], i: number): number {
  const near = (j: number) => (points[j]?.segment === points[i].segment ? Math.abs(points[j].atM - points[i].atM) / 2 : 0);
  return near(i - 1) + near(i + 1);
}

/**
 * La portion de trace que des points représentent : un demi-pas de chaque côté, sans sortir du segment.
 * Un point isolé garde ainsi un début et une fin distincts.
 */
function widener(points: TrackPoint[], stepM: number) {
  const ends = new Map<number, [number, number]>();
  for (const { segment, atM } of points) ends.set(segment, [ends.get(segment)?.[0] ?? atM, atM]);
  return (from: TrackPoint, to: TrackPoint): TrackSpan => {
    const [start, end] = ends.get(from.segment)!;
    return { fromM: Math.round(Math.max(start, from.atM - stepM / 2)), toM: Math.round(Math.min(end, to.atM + stepM / 2)) };
  };
}

/** Les portions de trace dont les points sont retenus par `marked`. */
export function markedSpans(points: TrackPoint[], marked: boolean[], stepM: number): TrackSpan[] {
  const widen = widener(points, stepM);
  return runs(points, marked.map((is) => is || undefined), stepM).map(({ from, to }) => widen(from, to));
}

const tens = (meters: number) => Math.round(meters / 10) * 10;

export function steepPortions(points: TrackPoint[], sampleAt: SampleAt, stepM = STEP_M): { portions: SteepPortion[]; unreadM: number; steepM: number } {
  let unreadM = 0;
  let steepM = 0;
  const steep = points.map((point, i) => {
    const terrain = terrainAt(sampleAt, point);
    if (!terrain) {
      unreadM += share(points, i);
      return null;
    }
    if (terrain.slope < STEEP_SLOPE) return undefined;
    steepM += share(points, i);
    return terrain;
  });
  const widen = widener(points, stepM);
  const portions = runs(points, steep, stepM).map(({ from, to, values }) => ({
    ...widen(from, to),
    lowM: tens(Math.min(...values.map((v) => v.elevation))),
    highM: tens(Math.max(...values.map((v) => v.elevation))),
    maxSlope: Math.round(Math.max(...values.map((v) => v.slope))),
    aspects: [...new Set(values.flatMap((v): Aspect[] => (v.aspect ? [v.aspect] : [])))],
  }));
  return { portions, unreadM: Math.round(unreadM), steepM: Math.round(steepM) };
}

/** Un contour et sa provenance. `polygons` : contour puis trous, en `[longitude, latitude]`. */
export type GlacierShape = { key: string; name: string; source: GlacierSourceId; year: number | null; polygons: number[][][][] };

function boxOf(polygons: number[][][][]) {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const rings of polygons) {
    for (const [lon, lat] of rings[0] ?? []) {
      [west, south, east, north] = [Math.min(west, lon), Math.min(south, lat), Math.max(east, lon), Math.max(north, lat)];
    }
  }
  return (point: LatLon) => point.lon >= west && point.lon <= east && point.lat >= south && point.lat <= north;
}

export function glacierCrossings(points: TrackPoint[], shapes: GlacierShape[], stepM = STEP_M): CrossedGlacier[] {
  const widen = widener(points, stepM);
  return shapes
    .flatMap(({ name, source, year, polygons }) => {
      const near = boxOf(polygons);
      const inside = points.map((point) => (near(point) && polygons.some((rings) => pointInPolygon(point, rings)) ? true : undefined));
      return runs(points, inside, stepM).map(({ from, to }) => ({ ...widen(from, to), name, source, year }));
    })
    .sort((a, b) => a.fromM - b.fromM);
}

export const GLACIER_PAGE = 1000;

/** Seul le rectangle de la trace part à l'IGN, arrondi vers l'extérieur au centième de degré (environ 1 km). */
export function glaciersUrl(base: string, points: LatLon[], startIndex: number) {
  const [west, south, east, north] = points.reduce(
    ([w, s, e, n], { lat, lon }) => [Math.min(w, lon), Math.min(s, lat), Math.max(e, lon), Math.max(n, lat)],
    [Infinity, Infinity, -Infinity, -Infinity],
  );
  const box = [Math.floor(west * 100), Math.floor(south * 100), Math.ceil(east * 100), Math.ceil(north * 100)].map((v) => v / 100).join(",");
  return `${base}?${new URLSearchParams({
    SERVICE: "WFS", VERSION: "2.0.0", REQUEST: "GetFeature", TYPENAMES: "BDTOPO_V3:surface_hydrographique", OUTPUTFORMAT: "application/json",
    SRSNAME: "CRS:84", COUNT: String(GLACIER_PAGE), STARTINDEX: String(startIndex), SORTBY: "cleabs",
    PROPERTYNAME: "cleabs,nature,cpx_toponyme_de_plan_d_eau,date_modification,geometrie",
    // Le filtre porte le rectangle : le paramètre BBOX à côté d'un CQL_FILTER ne rend rien (constaté le 28/12/2026).
    CQL_FILTER: `nature = 'Glacier, névé' AND BBOX(geometrie,${box},'CRS:84')`,
  })}`;
}

type Feature = { properties?: Record<string, unknown>; geometry?: { type?: string; coordinates?: unknown } };

/** `null` : réponse illisible, ce qui n'est pas « aucun glacier ». */
export function parseIgnGlaciers(json: unknown): { shapes: GlacierShape[]; matched: number | null; returned: number } | null {
  const { features, numberMatched } = (json ?? {}) as { features?: unknown; numberMatched?: unknown };
  if (!Array.isArray(features)) return null;
  const shapes = (features as Feature[]).flatMap(({ properties, geometry }) => {
    const coordinates = geometry?.coordinates;
    if (properties?.nature !== "Glacier, névé" || !Array.isArray(coordinates)) return [];
    const polygons = geometry?.type === "Polygon" ? [coordinates] : geometry?.type === "MultiPolygon" ? coordinates : null;
    if (!polygons) return [];
    const name = properties.cpx_toponyme_de_plan_d_eau;
    const year = Number(String(properties.date_modification ?? "").slice(0, 4));
    return [{ key: String(properties.cleabs), name: typeof name === "string" ? name : "", source: "ign" as const, year: year > 1900 ? year : null, polygons: polygons as number[][][][] }];
  });
  return { shapes, matched: typeof numberMatched === "number" ? numberMatched : null, returned: features.length };
}

const ITALIAN = ["val-aoste", "piemont", "lombardie", "venetie", "trentin"];
const UNREAD: Record<string, BorderCountry> = { autriche: "Autriche", espagne: "Espagne", andorre: "Andorre" };

/** Le pays d'une zone voisine dont les contours ne sont pas lus. */
function unreadCountries(zones: string[]): BorderCountry[] {
  const out = zones.flatMap((zone) => UNREAD[zone] ?? []);
  if (zones.includes("italie") && (!zones.includes("sud-tyrol") || ITALIAN.some((zone) => zones.includes(zone)))) out.push("Italie");
  return out;
}

/**
 * Quelles sources interroger d'après le pays de chaque point, jamais d'après le rectangle d'un fichier (celui de Suisse
 * contient des glaciers français qu'il n'a pas). Les zones à moins de 2 km d'une limite sont rendues ensemble : sans
 * aucune source, la portion est dite non couverte ; avec une source et un voisin non lu, ce voisin est nommé.
 */
export function terrainCoverage(points: TrackPoint[], zonesOf: (index: number) => string[], stepM = STEP_M): { sources: GlacierSourceId[]; uncovered: TrackSpan[]; border: BorderCountry[] } {
  const sources = new Set<GlacierSourceId>();
  const border = new Set<BorderCountry>();
  const missing = points.map((_, i) => {
    const zones = zonesOf(i);
    const here = ([["france", "ign"], ["suisse", "suisse"], ["sud-tyrol", "haut-adige"]] as const).filter(([zone]) => zones.includes(zone));
    for (const [, source] of here) sources.add(source);
    if (here.length) for (const country of unreadCountries(zones)) border.add(country);
    return here.length === 0;
  });
  return { sources: [...sources], uncovered: markedSpans(points, missing, stepM), border: [...border] };
}
