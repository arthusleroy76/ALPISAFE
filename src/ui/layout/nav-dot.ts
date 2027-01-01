/** Géométrie du point qui marque l'entrée courante du menu : sa place et son saut. Aucun DOM. */

export type Dot = { x: number; y: number };
type Box = { left: number; top: number; height: number };

/** Diamètre du point et son écart au libellé. `globals.css` réserve la même place devant l'entrée courante. */
const DOT = 8;
const GAP = 5;

/* Le mouvement est relevé image par image sur la vidéo donnée par la personne le 01/01/2027. */
/** Temps en l'air, le même pour un saut court ou long. */
const FLIGHT_MS = 450;
/** Ce qui suit le contact : écrasement, petit rebond, repos. `lift` se compte en diamètres. */
const LANDING = [
  { ms: 30, lift: 0, sx: 1.19, sy: .8 },
  { ms: 65, lift: .22, sx: 1.04, sy: .94 },
  { ms: 100, lift: .38, sx: .93, sy: 1.06 },
  { ms: 130, lift: .44, sx: .89, sy: 1.1 },
  { ms: 165, lift: .22, sx: .97, sy: 1 },
  { ms: 200, lift: .04, sx: 1.04, sy: .94 },
  { ms: 235, lift: 0, sx: 1.04, sy: .96 },
  { ms: 270, lift: 0, sx: 1, sy: 1 },
];
export const HOP_MS = FLIGHT_MS + LANDING.at(-1)!.ms;
/** Hauteur de la cloche : une part de la distance, et jamais moins de `MIN_RISE`. */
const RISE = .4;
const MIN_RISE = 31;
/** Étirement au sommet. */
const STRETCH = { x: -.16, y: .24 };

export function dotAt(label: Box, header: Pick<Box, "left" | "top">): Dot {
  return { x: label.left - header.left - GAP - DOT / 2, y: label.top - header.top + label.height / 2 };
}

/** La transformation qui pose le centre du point en `at`, écrasé ou étiré. */
export const placed = ({ x, y }: Dot, sx = 1, sy = 1) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;

export function hopFrames(from: Dot, to: Dot): Keyframe[] {
  const rise = Math.max(MIN_RISE, RISE * Math.abs(to.x - from.x));
  // L'en-tête touche le haut de l'écran : au sommet, le point étiré y reste entier.
  const peak = Math.max(DOT * (1 + STRETCH.y) / 2, Math.min(from.y, to.y) - rise);
  // Ce qui manque à la ligne droite, au milieu du trajet, pour atteindre le sommet.
  const lift = (from.y + to.y) / 2 - peak;
  const steps = 16;
  const flight = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const bell = 4 * t * (1 - t);
    const at = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - lift * bell };
    return { offset: t * FLIGHT_MS / HOP_MS, transform: placed(at, 1 + STRETCH.x * bell, 1 + STRETCH.y * bell) };
  });
  const landing = LANDING.map(({ ms, lift: up, sx, sy }) => (
    { offset: (FLIGHT_MS + ms) / HOP_MS, transform: placed({ x: to.x, y: to.y - up * DOT }, sx, sy) }
  ));
  return [...flight, ...landing];
}
