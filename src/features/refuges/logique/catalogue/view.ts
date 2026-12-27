/** Ce que montrent la liste et la carte, une fois les filtres appliqués. */
import { haversineM } from "@/shared/trace/stats";
import type { Bbox } from "@/shared/geo/geo";
import { cellsFor } from "./cells";
import type { Point } from "./points";

/** Faux quand aucune case lue ne touche la zone : une liste vide n'y dit rien. */
export const covers = (bounds: Bbox, cells: Record<string, number>) => cellsFor(bounds).some((cell) => cell in cells);

/** Le nom sans ce qui précède sa première lettre ou son premier chiffre : un guillemet ne fait pas passer devant. */
const sortName = (name: string) => name.replace(/^[^\p{L}\p{N}]+/u, "");

export type Listed = { point: Point; distanceM: number | null };

export const inBounds = (points: Point[], bounds: Bbox | null) =>
  bounds ? points.filter(({ lat, lng }) => lng >= bounds[0] && lat >= bounds[1] && lng <= bounds[2] && lat <= bounds[3]) : points;

const byName = ({ name: a }: Point, { name: b }: Point) =>
  Number(a === null) - Number(b === null) || sortName(a ?? "").localeCompare(sortName(b ?? ""), "fr");

type LatLng = { lat: number; lng: number };

/**
 * `bounds` : la partie visible de la carte, `null` pour tout garder. Au plus près de `position` d'abord ; sans elle,
 * au plus près de `center`, le centre de la carte ; sans les deux, par nom, les sans-nom à la fin. Le nom départage
 * les distances égales. `distanceM` n'est rempli que depuis la position de la personne. Aucun autre classement.
 */
export function listed(points: Point[], bounds: Bbox | null, position: LatLng | null, center: LatLng | null = null): Listed[] {
  const from = position ?? center;
  const rows = inBounds(points, bounds).map((point) => ({
    point,
    distanceM: from ? haversineM({ lat: from.lat, lon: from.lng }, { lat: point.lat, lon: point.lng }) : null,
  }));
  rows.sort((a, b) => (from ? a.distanceM! - b.distanceM! : 0) || byName(a.point, b.point));
  return position ? rows : rows.map(({ point }) => ({ point, distanceM: null }));
}

export const toFeatures = (points: Point[]): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: points.map(({ id, category, lat, lng }) => ({
    type: "Feature", properties: { id, category }, geometry: { type: "Point", coordinates: [lng, lat] },
  })),
});
