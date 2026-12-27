import type { Point } from "./points";

type Place = Pick<Point, "id" | "name" | "altitude" | "countries" | "massif" | "lat" | "lng">;

const degrees = (value: number) => Math.abs(value).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const coordinates = ({ lat, lng }: Place) => `${degrees(lat)}° ${lat < 0 ? "S" : "N"}, ${degrees(lng)}° ${lng < 0 ? "O" : "E"}`;

/**
 * Par identifiant, ce qui distingue un refuge d'un autre du même nom : altitude, pays et massif connus, plus les
 * coordonnées quand ils ne suffisent pas. Une habilitation ou une déclaration ne doit pas partir sur le mauvais refuge.
 */
export function placeLabels(points: Place[]): Map<string, string> {
  const known = (p: Place) => [p.altitude === null ? null : `${p.altitude.toLocaleString("fr-FR")} m`, p.countries.join(", "), p.massif].filter(Boolean).join(" · ");
  const seen = new Map<string, number>();
  const key = (p: Place) => `${p.name}\n${known(p)}`;
  for (const p of points) seen.set(key(p), (seen.get(key(p)) ?? 0) + 1);
  return new Map(points.map((p) => [p.id, seen.get(key(p))! > 1 ? [known(p), coordinates(p)].filter(Boolean).join(" · ") : known(p)]));
}
