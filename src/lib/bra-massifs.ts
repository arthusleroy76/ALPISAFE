import { massifAt, type MassifContour } from "@/domain/avalanche/massif-at";
import type { Point } from "@/domain/weather/forecast";

/** Les contours sont chargés à la première recherche, et le point reste sur l'appareil. `undefined` : contours illisibles. */
export async function findMassif(point: Point): Promise<number | null | undefined> {
  try {
    const { default: contours } = await import("@/design/bra-massifs.json");
    return massifAt(contours.massifs as MassifContour[], point);
  } catch {
    return undefined;
  }
}
