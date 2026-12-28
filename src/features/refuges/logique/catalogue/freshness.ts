/** Une réponse plus ancienne que le catalogue publié ferait revenir d'anciennes valeurs sur les fiches. */
import { isDay } from "@/shared/validation/read";
import { cellOf } from "./cells";
import type { Structure } from "./structure";

/** Par case, la date des données la plus ancienne acceptable : la modification OpenStreetMap la plus récente déjà publiée. */
export function dataLimits(published: Structure[]): Map<string, string> {
  const limits = new Map<string, string>();
  for (const { lat, lng, references } of published) {
    const cell = cellOf(lat, lng);
    for (const { source, sourceDate } of references) {
      if (source === "osm" && isDay(sourceDate) && sourceDate > (limits.get(cell) ?? "")) limits.set(cell, sourceDate);
    }
  }
  return limits;
}
