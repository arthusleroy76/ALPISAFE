import { findMassif } from "@/features/meteo-avalanches/avalanches/donnees/bra-massifs";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { Contour } from "@/features/preparation-sorties/logique/sortie/elsewhere";
import { zonesAt } from "@/features/preparation-sorties/logique/sortie/zones-at";

/** Les zones administratives de chaque point, lues sur l'appareil. `null` : les limites n'ont pas chargé. */
export async function findAreas(points: Point[]): Promise<string[][] | null> {
  try {
    const { default: boundaries } = await import("./limites-administratives.json");
    return points.map((point) => zonesAt(boundaries, point));
  } catch {
    return null;
  }
}

/**
 * Lit les limites (Natural Earth) et les contours des massifs de Météo-France, chargés à la première demande ;
 * le point reste sur l'appareil. `null` : ils n'ont pas chargé.
 */
export async function findContour(point: Point): Promise<Contour | null> {
  try {
    const [massif, { default: boundaries }] = await Promise.all([findMassif(point), import("./limites-administratives.json")]);
    if (massif === undefined) return null;
    return { massif: massif !== null, areas: zonesAt(boundaries, point) };
  } catch {
    return null;
  }
}
