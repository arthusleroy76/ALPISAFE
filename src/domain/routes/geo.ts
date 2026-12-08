/**
 * Zones cherchées pour les itinéraires en ligne, et passages entre degrés et mètres (EPSG:3857).
 */
export type Bbox = [west: number, south: number, east: number, north: number];

/** Rayon de la zone cherchée autour du centre de la carte (rectangle de 10 km de côté). */
export const ROUTES_RADIUS_M = 5_000;
/** Marge dont on élargit la zone pour découper une relation qui dépasse. */
export const CLIP_MARGIN_M = 2_000;

const METRES_PER_DEGREE = 111_195;
const EARTH_RADIUS_M = 6_378_137;
const shrink = (lat: number) => Math.cos((lat * Math.PI) / 180);
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

/** Rectangle élargi de la marge, dans toutes les directions. */
export function widen(bbox: Bbox, marginM: number): Bbox {
  const [west, south, east, north] = bbox;
  const dLat = marginM / METRES_PER_DEGREE;
  const dLon = dLat / shrink(Math.max(Math.abs(south), Math.abs(north)) + dLat);
  return [west - dLon, south - dLat, east + dLon, north + dLat];
}

export function areaAround(
  center: { lat: number; lng: number },
  radiusM = ROUTES_RADIUS_M,
): { center: { lat: number; lng: number }; bbox: Bbox } {
  const point: Bbox = [center.lng, center.lat, center.lng, center.lat];
  return { center, bbox: widen(point, radiusM) };
}

/** Mètres EPSG:3857 vers degrés. */
export function toWgs84(x: number, y: number): { lat: number; lon: number } {
  return {
    lon: toDegrees(x / EARTH_RADIUS_M),
    lat: toDegrees(2 * Math.atan(Math.exp(y / EARTH_RADIUS_M)) - Math.PI / 2),
  };
}

/** Rectangle en degrés vers [minX, minY, maxX, maxY] en mètres EPSG:3857. */
export function toMercatorBbox(b: Bbox): [minX: number, minY: number, maxX: number, maxY: number] {
  const x = (lon: number) => EARTH_RADIUS_M * toRadians(lon);
  const y = (lat: number) => EARTH_RADIUS_M * Math.log(Math.tan(Math.PI / 4 + toRadians(lat) / 2));
  return [x(b[0]), y(b[1]), x(b[2]), y(b[3])];
}

/** Distance à vol d'oiseau du centre au rectangle ; 0 si le centre est dedans. */
export function distanceToBboxM(center: { lat: number; lng: number }, bbox: Bbox): number {
  const [west, south, east, north] = bbox;
  const lat = Math.min(Math.max(center.lat, south), north);
  const lng = Math.min(Math.max(center.lng, west), east);
  const dy = (center.lat - lat) * METRES_PER_DEGREE;
  const dx = (center.lng - lng) * shrink(center.lat) * METRES_PER_DEGREE;
  return Math.hypot(dx, dy);
}

/** Plus grande largeur ou hauteur acceptée pour une zone demandée au relais, en degrés. */
const MAX_SPAN_DEGREES = 0.5;

/** Zone « O,S,E,N » reçue en paramètre : `null` si elle n'est pas numérique, à l'envers ou trop large. */
export function askedRoutesArea(value: string | null): Bbox | null {
  const parts = (value ?? "").split(",");
  if (parts.length !== 4 || parts.some((part) => part.trim() === "")) return null;
  const [west, south, east, north] = parts.map(Number);
  if (![west, south, east, north].every(Number.isFinite)) return null;
  if (east <= west || north <= south || east - west > MAX_SPAN_DEGREES || north - south > MAX_SPAN_DEGREES) return null;
  if (south < -90 || north > 90 || west < -180 || east > 180) return null;
  return [west, south, east, north];
}
