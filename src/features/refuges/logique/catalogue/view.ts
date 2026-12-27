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

/**
 * `bounds` : la partie visible de la carte, `null` pour tout garder. `position` : au plus près d'abord ; sans elle,
 * par nom, les sans-nom à la fin. Aucun autre classement.
 */
export function listed(points: Point[], bounds: Bbox | null, position: { lat: number; lng: number } | null): Listed[] {
  const rows = inBounds(points, bounds).map((point) => ({
    point,
    distanceM: position ? haversineM({ lat: position.lat, lon: position.lng }, { lat: point.lat, lon: point.lng }) : null,
  }));
  if (position) return rows.sort((a, b) => a.distanceM! - b.distanceM!);
  return rows.sort(({ point: a }, { point: b }) =>
    Number(a.name === null) - Number(b.name === null) || sortName(a.name ?? "").localeCompare(sortName(b.name ?? ""), "fr"));
}

export const toFeatures = (points: Point[]): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: points.map(({ id, category, lat, lng }) => ({
    type: "Feature", properties: { id, category }, geometry: { type: "Point", coordinates: [lng, lat] },
  })),
});
