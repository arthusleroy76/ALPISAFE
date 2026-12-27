import { findMassif } from "./bra-massifs";
import { AINEVA_REGIONS, isAinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import { parseContours } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import { inside } from "@/features/meteo-avalanches/avalanches/logique/common";
import { coverageOf, type Coverage } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

/** Boîtes [ouest, sud, est, nord] des contours : hors d'elles, rien n'est chargé. */
const BOXES: Array<[number, number, number, number]> = [[6.6, 42.6, 14, 46.7], [0.6, 42.5, 1.1, 42.9]];
export const mayBeItalyOrAran = ({ lng, lat }: Point) => BOXES.some(([w, s, e, n]) => lng >= w && lng <= e && lat >= s && lat <= n);

/**
 * La région AINEVA ou le Val d'Aran dont une micro-région EAWS contient le point ; elle passe avant les esquisses de
 * `coverageOf`. Les contours sont chargés à la première recherche, le point reste sur l'appareil.
 * `null` : aucune, la proposition de `coverageOf` vaut. Rejette si les contours ne chargent pas.
 */
export async function findCoverage(point: Point): Promise<Coverage | null> {
  if (!mayBeItalyOrAran(point)) return null;
  const { default: file } = await import("./eaws-regions-italie-aran.json");
  const id = Object.entries(parseContours(file)).find(([, polygons]) =>
    polygons.some(([outline, ...holes]) => inside(outline, point) && !holes.some((hole) => inside(hole, point))))?.[0];
  if (!id) return null;
  // Sur la crête frontière, les deux contours se touchent : un point dans un massif français reste français.
  if (coverageOf(point).source === "france" && typeof (await findMassif(point)) === "number") return null;
  if (id.startsWith("ES-CT-L")) return { source: "aran", area: "Val d’Aran" };
  const region = id.slice(0, 5);
  return isAinevaRegion(region) ? { source: "aineva", area: AINEVA_REGIONS[region].area, region } : null;
}
