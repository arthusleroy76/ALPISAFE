import { massifAt, type MassifContour } from "@/features/meteo-avalanches/avalanches/logique/massif-at";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

/** Les contours sont chargés à la première recherche, et le point reste sur l'appareil. `undefined` : contours illisibles. */
export async function findMassif(point: Point): Promise<number | null | undefined> {
  try {
    const { default: contours } = await import("./bra-massifs.json");
    return massifAt(contours.massifs as MassifContour[], point);
  } catch {
    return undefined;
  }
}
