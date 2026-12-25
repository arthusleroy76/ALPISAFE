/** Massif du bulletin français dont le contour contient un point. Jamais le massif le plus proche. */
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { inside, type Ring } from "./common";

export type MassifContour = { id: number; polygons: Ring[][] };

/** Degrés : environ 1 cm. */
const ON_EDGE = 1e-7;

function onRing(ring: Ring, { lng, lat }: Point) {
  return ring.some(([bx, by], i) => {
    const [ax, ay] = ring[i === 0 ? ring.length - 1 : i - 1];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((lng - ax) * dx + (lat - ay) * dy) / (dx * dx + dy * dy || 1)));
    const [ex, ey] = [lng - ax - t * dx, lat - ay - t * dy];
    return ex * ex + ey * ey < ON_EDGE * ON_EDGE;
  });
}

const covers = ([outline, ...holes]: Ring[], point: Point) =>
  onRing(outline, point) || (inside(outline, point) && !holes.some((hole) => inside(hole, point)));

/** `null` hors de tout contour, et sur un point commun à deux massifs : aucun n'est choisi à la place de l'autre. */
export function massifAt(massifs: MassifContour[], point: Point): number | null {
  const found = massifs.filter((massif) => massif.polygons.some((polygon) => covers(polygon, point)));
  return found.length === 1 ? found[0].id : null;
}
