/** Les points à situer pour choisir les numéros : le lieu et la trace. La lecture des limites se fait à part. */
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { placeKey, trackStamp } from "@/features/preparation-sorties/logique/parcours/prep";
import { parseGpx } from "@/shared/gpx/parse";

/** Assez serré pour la marge de 2 km des limites, sur une trace d'une journée ou de plusieurs. */
const SAMPLES = 300;

const areaPlace = ({ prep, main }: SavedOuting) => `${placeKey(prep?.place ?? null)}|${main ? trackStamp(main.text) : ""}`;
/** À augmenter quand le calcul des zones change : elles sont alors calculées de nouveau. */
export const areaKey = (outing: SavedOuting) => `2|${areaPlace(outing)}`;

/** Les zones ne dépendent que des positions : elles suivent la trace quand seules ses altitudes changent. */
export function moveArea(before: SavedOuting, after: SavedOuting): SavedOuting {
  const rescue = after.prep?.rescue;
  const current = rescue?.area?.key === areaKey(before);
  // Une clé d'un ancien calcul garde sa forme : les zones seront calculées de nouveau.
  if (!rescue?.area || (!current && rescue.area.key !== areaPlace(before))) return after;
  return { ...after, prep: { ...after.prep!, rescue: { ...rescue, area: { ...rescue.area, key: current ? areaKey(after) : areaPlace(after) } } } };
}

/** Les zones gardées pour ce lieu et cette trace. Celles d'un ancien calcul valent tant qu'aucun nouveau n'a réussi. */
export function zonesKept(outing: SavedOuting): string[] {
  const area = outing.prep?.rescue?.area;
  return area && (area.key === areaKey(outing) || area.key === areaPlace(outing)) ? area.zones : [];
}

export function areaPoints({ prep, main }: SavedOuting): Point[] {
  const place = prep?.place ? [{ lat: prep.place.lat, lng: prep.place.lng }] : [];
  if (!main) return place;
  try {
    const points = parseGpx(main.text).segments.flatMap((segment) => segment.points);
    const step = Math.max(1, Math.ceil(points.length / SAMPLES));
    const kept = points.filter((_, i) => i % step === 0 || i === points.length - 1);
    return [...place, ...kept.map(({ lat, lon }) => ({ lat, lng: lon }))];
  } catch {
    return place;
  }
}

const COUNTRIES = ["france", "suisse", "italie", "autriche", "andorre", "espagne", "liechtenstein"];
export const UNKNOWN_ZONE = "inconnu";

/** `perPoint` : les zones de chaque point. Un point hors des pays reconnus le dit au lieu de disparaître. */
export function zonesOf(points: Point[], perPoint: string[][]): string[] {
  const all = points.flatMap((_, i) => {
    const zones = perPoint[i] ?? [];
    return zones.some((zone) => COUNTRIES.includes(zone)) ? zones : [...zones, UNKNOWN_ZONE];
  });
  return [...new Set(all)].sort();
}
