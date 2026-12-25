/**
 * Altitudes lues dans les tuiles de relief (Terrarium, 512 px) : calculs purs, sans réseau.
 * Une altitude du relief n'est pas une mesure : c'est la valeur du modèle de terrain au point.
 */
import { haversineM } from "@/shared/trace/stats";

export const TILE_SIZE = 512;
/** Environ 13 m par pixel à 45° de latitude : assez fin pour un trait posé à la main. */
export const SAMPLE_ZOOM = 12;
/** Au-delà, un tracé couvre trop de tuiles pour être lu d'un coup. */
export const MAX_TILES = 24;
export const STEP_M = 100;
const MAX_POINTS = 3000;

export type LatLon = { lat: number; lon: number };

/** Tuile et position en pixels (virgule comprise) d'un point, au zoom donné. */
export function tilePosition(lat: number, lon: number, zoom: number): { x: number; y: number; px: number; py: number } {
  const n = 2 ** zoom;
  const sin = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180);
  const fx = ((lon + 180) / 360) * n;
  const fy = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * n;
  const x = Math.min(n - 1, Math.max(0, Math.floor(fx)));
  const y = Math.min(n - 1, Math.max(0, Math.floor(fy)));
  return { x, y, px: (fx - x) * TILE_SIZE, py: (fy - y) * TILE_SIZE };
}

export const terrariumMeters = (r: number, g: number, b: number) => r * 256 + g + b / 256 - 32768;

/** Altitude interpolée entre les quatre pixels voisins ; `data` : pixels RGBA, les centres de pixels sont à `i + 0,5`. */
export function sampleTile(data: ArrayLike<number>, px: number, py: number, size = TILE_SIZE): number {
  const at = (ix: number, iy: number) => {
    const i = (Math.min(size - 1, Math.max(0, iy)) * size + Math.min(size - 1, Math.max(0, ix))) * 4;
    return terrariumMeters(data[i], data[i + 1], data[i + 2]);
  };
  const u = px - 0.5;
  const v = py - 0.5;
  const [x0, y0] = [Math.floor(u), Math.floor(v)];
  const [fx, fy] = [u - x0, v - y0];
  const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
  const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}

/** Pas entre deux points lus : cent mètres, élargi sur un très long tracé pour garder un nombre de points raisonnable. */
export const stepFor = (totalM: number) => Math.max(STEP_M, Math.ceil(totalM / MAX_POINTS));

/** Les points posés sont gardés ; des points intermédiaires, en ligne droite, ne laissent jamais plus que `stepM` entre deux. */
export function densify(points: LatLon[], stepM: number): LatLon[] {
  return points.flatMap((point, i) => {
    if (i === 0) return [point];
    const before = points[i - 1];
    const parts = Math.max(1, Math.ceil(haversineM(before, point) / stepM));
    const inner = Array.from({ length: parts - 1 }, (_, k) => ({
      lat: before.lat + ((point.lat - before.lat) * (k + 1)) / parts,
      lon: before.lon + ((point.lon - before.lon) * (k + 1)) / parts,
    }));
    return [...inner, point];
  });
}

export const tileKeys = (points: LatLon[], zoom: number): Set<string> =>
  new Set(points.map((p) => {
    const { x, y } = tilePosition(p.lat, p.lon, zoom);
    return `${zoom}/${x}/${y}`;
  }));
