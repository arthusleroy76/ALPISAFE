import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

/** Limites administratives réduites par `scripts/limites-administratives.mjs` : des arcs partagés, puis ceux de chaque zone. */
export type Boundaries = { arcs: number[][]; zones: Record<string, number[]> };

/** La donnée n'est pas plus précise, et sur une crête la personne a besoin des deux côtés. */
const MARGIN_KM = 2;
const ROUND = 1000;
const KM_PER_DEGREE = 111.2;

/** Les zones dont le point est à l'intérieur, ou à moins de 2 km de la limite. */
export function zonesAt({ arcs, zones }: Boundaries, point: Point): string[] {
  const scale = Math.cos((point.lat * Math.PI) / 180) * KM_PER_DEGREE;
  // Chaque arc, vu du point : sa plus courte distance, et s'il croise un nombre impair de fois la demi-droite vers l'est.
  const seen = arcs.map((arc) => {
    let [x, y] = [0, 0];
    let [fromX, fromY] = [0, 0];
    let distance = Infinity;
    let crossed = false;
    for (let i = 0; i < arc.length; i += 2) {
      x += arc[i];
      y += arc[i + 1];
      const toX = (x / ROUND - point.lng) * scale;
      const toY = (y / ROUND - point.lat) * KM_PER_DEGREE;
      if (i > 0) {
        const [dx, dy] = [toX - fromX, toY - fromY];
        const t = dx || dy ? Math.max(0, Math.min(1, -(fromX * dx + fromY * dy) / (dx * dx + dy * dy))) : 0;
        distance = Math.min(distance, Math.hypot(fromX + t * dx, fromY + t * dy));
        if (fromY > 0 !== toY > 0 && fromX - (fromY * dx) / dy > 0) crossed = !crossed;
      }
      [fromX, fromY] = [toX, toY];
    }
    return { distance, crossed };
  });
  return Object.entries(zones)
    .filter(([, ids]) => ids.some((id) => seen[id].distance < MARGIN_KM) || ids.filter((id) => seen[id].crossed).length % 2 === 1)
    .map(([zone]) => zone);
}
