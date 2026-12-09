/** Nom de l'image du chevron dans le style de la carte. */
export const ARROW_ID = "trace-arrow";

const SIZE = 32;
/** Les trois points du chevron, en fraction du carré : il pointe vers la droite, le sens de la ligne. */
const POINTS: Array<[number, number]> = [[0.36, 0.2], [0.66, 0.5], [0.36, 0.8]];
const HALF_WIDTH = 0.09 * SIZE;

function distanceToSegment(px: number, py: number, [ax, ay]: [number, number], [bx, by]: [number, number]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Chevron blanc sur fond transparent, dessiné sans canvas (donc testable), à poser sur la trace.
 * Deux pixels d'image par pixel d'écran.
 */
export function arrowImage(): { width: number; height: number; data: Uint8ClampedArray } {
  const [a, b, c] = POINTS.map(([x, y]) => [x * SIZE, y * SIZE] as [number, number]);
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const d = Math.min(distanceToSegment(x + 0.5, y + 0.5, a, b), distanceToSegment(x + 0.5, y + 0.5, b, c));
      const alpha = Math.max(0, Math.min(1, HALF_WIDTH - d + 0.5));
      const i = (y * SIZE + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(alpha * 255);
    }
  }
  return { width: SIZE, height: SIZE, data };
}
