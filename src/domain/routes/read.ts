/**
 * Petits outils de lecture prudente, partagés par les sources d'itinéraires.
 * Une réponse illisible donne une valeur vide ou `null`, jamais une erreur.
 */
import type { Bbox } from "./geo";

export type Position = { lat: number; lon: number };
export type Raw = Record<string, unknown>;

export const object = (value: unknown): Raw => (value && typeof value === "object" ? (value as Raw) : {});
export const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
export const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** Plus petit rectangle qui contient tous les points ; `null` s'il n'y en a aucun. */
export function boxOf(segments: Position[][]): Bbox | null {
  const points = segments.flat();
  if (!points.length) return null;
  const lons = points.map((p) => p.lon);
  const lats = points.map((p) => p.lat);
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
}
