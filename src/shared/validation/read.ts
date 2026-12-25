/**
 * Petits outils de lecture prudente, partagés par les sources d'itinéraires.
 * Une réponse illisible donne une valeur vide ou `null`, jamais une erreur.
 */
import type { Bbox } from "@/shared/geo/geo";

export type Position = { lat: number; lon: number };
export type Raw = Record<string, unknown>;

export const object = (value: unknown): Raw => (value && typeof value === "object" ? (value as Raw) : {});
export const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
export const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** Un vrai jour « AAAA-MM-JJ » : la forme ne suffit pas, « 2020-13-01 » ou « 2023-02-29 » sont refusés. */
export function isDay(value: unknown): value is string {
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Plus petit rectangle qui contient tous les points ; `null` s'il n'y en a aucun. */
export function boxOf(segments: Position[][]): Bbox | null {
  const points = segments.flat();
  if (!points.length) return null;
  const lons = points.map((p) => p.lon);
  const lats = points.map((p) => p.lat);
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
}
