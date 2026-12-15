/**
 * Croisement des contours de glaciers GLAMOS (inventaires suisses 1973 et 2023) avec une trace.
 * Logique pure : distance trace→contour, surface, appariement par identifiant SGI, rendu des lignes.
 * Aucune tendance ni cause n'est calculée ici, seulement un écart chiffré entre deux dates.
 */
import type { ParsedGpx } from "../gpx/types";

export type GlacierGeometry = { type: "Polygon"; coordinates: number[][][] } | { type: "MultiPolygon"; coordinates: number[][][][] };

/** Contour de 1973 : identifiant SGI seul, sans surface ni nom publiés dans ce fichier. */
export type OldGlacier = { id: string; geometry: GlacierGeometry };
/** Contour de 2023 : identifiant, nom et surface publiés par GLAMOS. */
export type NewGlacier = { id: string; name: string; areaKm2: number; geometry: GlacierGeometry };
export type GlacierData = { old: OldGlacier[]; new: NewGlacier[] };

/** Rectangle couvert par les deux fichiers GLAMOS du Valais, en degrés WGS84. */
export const VALAIS_BBOX = { minLon: 6.75, maxLon: 8.5, minLat: 45.85, maxLat: 46.6 };
/** Rayon de recherche autour de la trace : choix provisoire d'ingénierie, non validé par un guide. */
export const NEAR_GLACIER_M = 2000;

type GeojsonFeature = { properties?: Record<string, unknown>; geometry?: { type?: string; coordinates?: unknown } };
type GeojsonCollection = { features?: GeojsonFeature[] };

const isGeometry = (value: unknown): value is GlacierGeometry => {
  const geometry = value as { type?: string; coordinates?: unknown } | null;
  return !!geometry && (geometry.type === "Polygon" || geometry.type === "MultiPolygon") && Array.isArray(geometry.coordinates);
};

/** Une entrée sans identifiant ou géométrie reconnue est ignorée plutôt que de faire tomber la fiche. */
export function parseGlacierData(oldGeojson: unknown, newGeojson: unknown): GlacierData {
  const oldFeatures = (oldGeojson as GeojsonCollection | null)?.features;
  const newFeatures = (newGeojson as GeojsonCollection | null)?.features;
  const old: OldGlacier[] = [];
  for (const feature of Array.isArray(oldFeatures) ? oldFeatures : []) {
    const id = feature.properties?.SGI;
    if (typeof id === "string" && isGeometry(feature.geometry)) old.push({ id, geometry: feature.geometry });
  }
  const current: NewGlacier[] = [];
  for (const feature of Array.isArray(newFeatures) ? newFeatures : []) {
    const id = feature.properties?.["sgi-id"];
    const name = feature.properties?.name;
    const areaKm2 = feature.properties?.area_km2;
    if (typeof id === "string" && typeof name === "string" && typeof areaKm2 === "number" && isGeometry(feature.geometry)) {
      current.push({ id, name, areaKm2, geometry: feature.geometry });
    }
  }
  return { old, new: current };
}

type Bbox = { minLon: number; maxLon: number; minLat: number; maxLat: number };

function trackBbox(gpx: ParsedGpx): Bbox | null {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const segment of gpx.segments) {
    for (const { lat, lon } of segment.points) {
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    }
  }
  return Number.isFinite(minLon) ? { minLon, maxLon, minLat, maxLat } : null;
}

const bboxesOverlap = (a: Bbox, b: Bbox) => a.minLon <= b.maxLon && a.maxLon >= b.minLon && a.minLat <= b.maxLat && a.maxLat >= b.minLat;

/** Vrai quand l'emprise de la trace touche le rectangle du Valais : condition posée avant de lire les fichiers. */
export function trackTouchesValais(gpx: ParsedGpx): boolean {
  const bbox = trackBbox(gpx);
  return !!bbox && bboxesOverlap(bbox, VALAIS_BBOX);
}

function geometryBbox(geometry: GlacierGeometry): Bbox {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const rings of polygonsOf(geometry)) {
    for (const ring of rings) {
      for (const [lon, lat] of ring) {
        minLon = Math.min(minLon, lon);
        maxLon = Math.max(maxLon, lon);
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
      }
    }
  }
  return { minLon, maxLon, minLat, maxLat };
}

/** Marge large (en degrés) couvrant le rayon de recherche, pour écarter vite les glaciers trop loin. */
const BBOX_MARGIN_DEG = 0.03;

function polygonsOf(geometry: GlacierGeometry): number[][][][] {
  return geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
}

/** Mètres par degré, approximation locale suffisante à l'échelle d'une trace (projection équirectangulaire). */
const M_PER_DEG_LAT = 110_574;
const mPerDegLon = (lat: number) => 111_320 * Math.cos((lat * Math.PI) / 180);

function project(point: { lat: number; lon: number }, refLat: number): { x: number; y: number } {
  return { x: point.lon * mPerDegLon(refLat), y: point.lat * M_PER_DEG_LAT };
}

function distancePointSegmentM(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

function pointInRing(point: { lat: number; lon: number }, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const crosses = yi > point.lat !== yj > point.lat && point.lon < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

/** `rings[0]` est le contour extérieur, les suivants des trous. */
export function pointInPolygon(point: { lat: number; lon: number }, rings: number[][][]): boolean {
  if (!rings.length || !pointInRing(point, rings[0])) return false;
  return !rings.slice(1).some((hole) => pointInRing(point, hole));
}

/** Distance au contour en mètres ; 0 quand le point est dans le glacier. */
export function distanceToGeometryM(point: { lat: number; lon: number }, geometry: GlacierGeometry): number {
  const polygons = polygonsOf(geometry);
  if (polygons.some((rings) => pointInPolygon(point, rings))) return 0;
  const p = project(point, point.lat);
  let min = Infinity;
  for (const rings of polygons) {
    for (const ring of rings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const a = project({ lon: ring[i][0], lat: ring[i][1] }, point.lat);
        const b = project({ lon: ring[i + 1][0], lat: ring[i + 1][1] }, point.lat);
        min = Math.min(min, distancePointSegmentM(p, a, b));
      }
    }
  }
  return min;
}

/** Distance du point de la trace le plus proche au contour, en mètres. */
export function trackDistanceToGeometryM(gpx: ParsedGpx, geometry: GlacierGeometry): number {
  const bbox = geometryBbox(geometry);
  const margin = BBOX_MARGIN_DEG;
  let min = Infinity;
  for (const segment of gpx.segments) {
    for (const point of segment.points) {
      if (point.lon < bbox.minLon - margin || point.lon > bbox.maxLon + margin || point.lat < bbox.minLat - margin || point.lat > bbox.maxLat + margin) continue;
      min = Math.min(min, distanceToGeometryM(point, geometry));
      if (min === 0) return 0;
    }
  }
  return min;
}

function meanLat(geometry: GlacierGeometry): number {
  let sum = 0;
  let count = 0;
  for (const rings of polygonsOf(geometry)) {
    for (const ring of rings) {
      for (const [, lat] of ring) {
        sum += lat;
        count += 1;
      }
    }
  }
  return count ? sum / count : 0;
}

function shoelaceAreaM2(ring: number[][], refLat: number): number {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const a = project({ lon: ring[i][0], lat: ring[i][1] }, refLat);
    const b = project({ lon: ring[i + 1][0], lat: ring[i + 1][1] }, refLat);
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/** Surface en km², depuis la géométrie : projection locale, formule du lacet, trous soustraits. */
export function polygonAreaKm2(geometry: GlacierGeometry): number {
  const refLat = meanLat(geometry);
  let areaM2 = 0;
  for (const rings of polygonsOf(geometry)) {
    rings.forEach((ring, i) => {
      const ringArea = shoelaceAreaM2(ring, refLat);
      areaM2 += i === 0 ? ringArea : -ringArea;
    });
  }
  return areaM2 / 1_000_000;
}

export const round1 = (value: number) => Math.round(value * 10) / 10;
const formatArea = (km2: number) => round1(km2).toFixed(1).replace(".", ",");

/** Écart arrondi au point de pourcentage, signé avec un vrai signe moins. */
export function formatAreaChangePercent(oldKm2: number, newKm2: number): string {
  if (oldKm2 === 0) return "0 %";
  const change = Math.round(((newKm2 - oldKm2) / oldKm2) * 100);
  if (change === 0) return "0 %";
  return change < 0 ? `−${Math.abs(change)} %` : `+${change} %`;
}

export type MatchedGlacier = { id: string; old: OldGlacier | null; new: NewGlacier | null };

/** Appariement par identifiant SGI tel quel : un glacier fusionné ou séparé apparaît sans équivalent, jamais comme un recul. */
export function matchGlaciers(data: GlacierData): MatchedGlacier[] {
  const oldById = new Map<string, OldGlacier>();
  for (const glacier of data.old) if (!oldById.has(glacier.id)) oldById.set(glacier.id, glacier);
  const newById = new Map<string, NewGlacier>();
  for (const glacier of data.new) if (!newById.has(glacier.id)) newById.set(glacier.id, glacier);
  const ids = new Set<string>([...oldById.keys(), ...newById.keys()]);
  return [...ids].map((id) => ({ id, old: oldById.get(id) ?? null, new: newById.get(id) ?? null }));
}

/** Une ligne de « Ce qui a changé » pour un glacier apparié, ou `null` pour une entrée sans aucun contour. */
export function describeGlacierLine(match: MatchedGlacier): string | null {
  if (match.old && match.new) {
    const oldKm2 = polygonAreaKm2(match.old.geometry);
    return `${match.new.name} : 1973 ${formatArea(oldKm2)} km², 2023 ${formatArea(match.new.areaKm2)} km² (${formatAreaChangePercent(oldKm2, match.new.areaKm2)})`;
  }
  if (match.old) return `${match.old.id} : contour de 1973 sans équivalent en 2023 (disparu, fusionné ou renommé : à vérifier)`;
  if (match.new) return `${match.new.name} : pas de contour de 1973 avec cet identifiant (nouveau, séparé ou renommé : à vérifier)`;
  return null;
}

export type GlacierChanges =
  | { kind: "outside" }
  | { kind: "no-glacier-nearby" }
  | { kind: "unread" }
  | { kind: "comparisons"; lines: string[] };

/** Ce que la fiche doit dire de « Ce qui a changé », sans texte d'interface : `sheet.ts` choisit les mots. */
export function describeGlacierChanges(gpx: ParsedGpx, glaciers: GlacierData | null): GlacierChanges {
  if (!trackTouchesValais(gpx)) return { kind: "outside" };
  if (!glaciers) return { kind: "unread" };
  const distance = (geometry: GlacierGeometry | undefined) => (geometry ? trackDistanceToGeometryM(gpx, geometry) : Infinity);
  // Le glacier que la trace touche d'abord, puis les plus éloignés : l'ordre des fichiers ne dit rien.
  const lines = matchGlaciers(glaciers)
    .map((match) => ({ match, distanceM: Math.min(distance(match.old?.geometry), distance(match.new?.geometry)) }))
    .filter(({ distanceM }) => distanceM <= NEAR_GLACIER_M)
    .sort((a, b) => a.distanceM - b.distanceM)
    .map(({ match }) => describeGlacierLine(match))
    .filter((line): line is string => line !== null);
  return lines.length ? { kind: "comparisons", lines } : { kind: "no-glacier-nearby" };
}
