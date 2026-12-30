/** La courbe des pointillés, échantillonnée pour que la goutte la suive. Aucun écran ici. */
export type Point = [number, number];
export type Line = { points: Point[]; at: number[]; length: number };
export type Frame = { x: number; y: number; angle: number; sx: number; sy: number };

/** Un chemin SVG fait de commandes absolues M, L et C. */
export function samplePath(path: string, steps = 12): Point[] {
  const points: Point[] = [];
  for (const [, command, rest] of path.matchAll(/([MLC])([^MLC]*)/g)) {
    const values = rest.trim().split(/[\s,]+/).map(Number);
    const size = command === "C" ? 6 : 2;
    for (let i = 0; i < values.length; i += size) {
      const part = values.slice(i, i + size);
      if (command !== "C") {
        points.push([part[0], part[1]]);
        continue;
      }
      const [x0, y0] = points.at(-1)!;
      const [x1, y1, x2, y2, x3, y3] = part;
      for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        const u = 1 - t;
        const bezier = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
        points.push([bezier(x0, x1, x2, x3), bezier(y0, y1, y2, y3)]);
      }
    }
  }
  return points;
}

/** Longueurs cumulées, en pixels : le dessin est étiré, la longueur se compte après l'étirement. */
export function measure(path: Point[], scaleX: number, scaleY: number): Line {
  const points = path.map(([x, y]): Point => [x * scaleX, y * scaleY]);
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return { points, at, length: at.at(-1)! };
}

export function pointAt({ points, at, length }: Line, distance: number): { x: number; y: number; angle: number } {
  const s = Math.min(length, Math.max(0, distance));
  let i = 1;
  while (i < points.length - 1 && at[i] < s) i++;
  const [ax, ay] = points[i - 1];
  const [bx, by] = points[i];
  const t = (s - at[i - 1]) / (at[i] - at[i - 1] || 1);
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, angle: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI };
}

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** La vitesse de cette courbe, ramenée entre 0 et 1. */
const speed = (t: number) => 4 * Math.min(t, 1 - t) ** 2;
const STRETCH = 0.45;
const THIN = 0.22;
/** Le cap se lit un peu avant et un peu après, pour que les lacets ne fassent pas trembler la goutte. */
const LOOK = 9;

export function dropFrames(line: Line, from: number, to: number, count: number): Frame[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const s = from + (to - from) * ease(t);
    const { x, y } = pointAt(line, s);
    const before = pointAt(line, s - LOOK);
    const after = pointAt(line, s + LOOK);
    const angle = (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI;
    const v = speed(t);
    return { x, y, angle, sx: 1 + STRETCH * v, sy: 1 - THIN * v };
  });
}
