/** Géométrie du point qui marque l'entrée courante du menu : sa place et son saut. Aucun DOM. */

export type Dot = { x: number; y: number };
type Box = { left: number; top: number; width: number };

/** Durée d'un saut. */
export const HOP_MS = 540;
/** Diamètre du point, le même que `.nav-dot` dans `globals.css`. */
export const DOT = 7;
/** Du haut de l'entrée (44 px) au centre du point : au-dessus du libellé, sans le toucher. */
const RISE = 3;
/** Hauteur de la cloche au-dessus de la plus haute des deux places. */
const ARC = 12;
/** Part de la durée passée en l'air ; le reste est l'atterrissage. */
const FLIGHT = .8;

export function dotAt(entry: Box, header: Pick<Box, "left" | "top">): Dot {
  return { x: entry.left - header.left + entry.width / 2, y: entry.top - header.top + RISE };
}

/** La transformation qui pose le centre du point en `at`, écrasé ou étiré. */
export const placed = ({ x, y }: Dot, sx = 1, sy = 1) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${sx}, ${sy})`;

export function hopFrames(from: Dot, to: Dot): Keyframe[] {
  const peak = Math.max(DOT / 2, Math.min(from.y, to.y) - ARC);
  // Ce qui manque à la ligne droite, au milieu du trajet, pour atteindre le sommet.
  const lift = (from.y + to.y) / 2 - peak;
  const steps = 10;
  const flight = Array.from({ length: steps }, (_, i) => {
    const t = i / steps;
    const at = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - 4 * lift * t * (1 - t) };
    return { offset: t * FLIGHT, transform: placed(at) };
  });
  return [
    ...flight,
    { offset: FLIGHT, transform: placed(to) },
    { offset: .86, transform: placed(to, 1.35, .7) },
    { offset: .93, transform: placed(to, .9, 1.1) },
    { offset: 1, transform: placed(to) },
  ];
}
