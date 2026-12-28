import { findMassif } from "@/features/meteo-avalanches/avalanches/donnees/bra-massifs";
import { zoneAt } from "@/features/meteo-avalanches/avalanches/donnees/italy-aran-at";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { Contour } from "@/features/preparation-sorties/logique/sortie/elsewhere";

/**
 * Lit les contours déjà dans le dépôt (massifs de Météo-France, micro-régions EAWS), chargés à la première
 * demande ; le point reste sur l'appareil. `null` : ils n'ont pas chargé.
 */
export async function findContour(point: Point): Promise<Contour | null> {
  try {
    const [massif, { default: italyAran }, { default: euregio }] = await Promise.all([
      findMassif(point),
      import("@/features/meteo-avalanches/avalanches/donnees/eaws-regions-italie-aran.json"),
      import("@/features/meteo-avalanches/avalanches/donnees/eaws-regions.json"),
    ]);
    if (massif === undefined) return null;
    return { massif: massif !== null, region: zoneAt(italyAran, point) ?? zoneAt(euregio, point) ?? null };
  } catch {
    return null;
  }
}
