/** Contact entre un tracé et un contour, en longitude et latitude : un croisement ne dépend pas de la projection. */
export type Point = [number, number];
export type Ring = Point[];
export type MultiPolygon = Ring[][];
export type Segments = Array<{ points: Array<{ lat: number; lon: number }> }>;

type Box = [number, number, number, number];
type Edge = [Point, Point];

/** Les côtés sont comparés par paquets : une trace de milliers de points contre un grand parc reste rapide. */
const BLOCK = 32;

const boxOf = (edges: Edge[]): Box => {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const edge of edges) {
    for (const [x, y] of edge) {
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }
  }
  return box;
};
const overlap = (a: Box, b: Box) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

function blocks(line: Point[]) {
  const out: Array<{ edges: Edge[]; box: Box }> = [];
  for (let start = 0; start < line.length - 1; start += BLOCK) {
    const edges = line.slice(start, start + BLOCK + 1).slice(1).map((end, i): Edge => [line[start + i], end]);
    out.push({ edges, box: boxOf(edges) });
  }
  return out;
}

/** Part du côté `a` (de 0 à 1) où il rencontre `b`, bouts compris ; `null` sans rencontre. */
function meet([p, p2]: Edge, [q, q2]: Edge): number | null {
  const [rx, ry] = [p2[0] - p[0], p2[1] - p[1]];
  const [sx, sy] = [q2[0] - q[0], q2[1] - q[1]];
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  const cross = rx * sy - ry * sx;
  const EPS = 1e-12;
  if (Math.abs(cross) > EPS) {
    const t = (dx * sy - dy * sx) / cross;
    const u = (dx * ry - dy * rx) / cross;
    return t >= -EPS && t <= 1 + EPS && u >= -EPS && u <= 1 + EPS ? t : null;
  }
  const length = rx * rx + ry * ry;
  if (!length || Math.abs(dx * ry - dy * rx) > EPS) return null;
  // Alignés : le premier point commun aux deux côtés.
  const t0 = (dx * rx + dy * ry) / length;
  const t1 = t0 + (sx * rx + sy * ry) / length;
  const from = Math.max(0, Math.min(t0, t1));
  return from <= Math.min(1, Math.max(t0, t1)) ? from : null;
}

/** Règle pair-impair sur tous les anneaux d'un polygone : un trou n'est pas dans la zone. */
function inside([x, y]: Point, rings: Ring[]): boolean {
  let odd = false;
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i += 1) {
      const [ax, ay] = ring[i - 1];
      const [bx, by] = ring[i];
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) odd = !odd;
    }
  }
  return odd;
}

/** Premier point, dans l'ordre du tracé, où il est dans la zone ou en touche le bord ; `null` sinon. */
export function firstContact(segments: Segments, zone: MultiPolygon): Point | null {
  const outline = zone.flatMap((rings) => rings.flatMap((ring) => blocks(ring)));
  if (!outline.length) return null;
  const zoneBox = boxOf(outline.flatMap((block) => block.edges));
  for (const segment of segments) {
    const line = segment.points.map(({ lon, lat }): Point => [lon, lat]);
    if (!line.length) continue;
    // Sans aucun croisement ensuite, un segment parti dehors reste dehors : son premier point suffit.
    if (zone.some((rings) => inside(line[0], rings))) return line[0];
    for (const part of blocks(line)) {
      if (!overlap(part.box, zoneBox)) continue;
      const near = outline.filter((block) => overlap(part.box, block.box));
      if (!near.length) continue;
      for (const edge of part.edges) {
        let first = Infinity;
        for (const block of near) {
          for (const side of block.edges) {
            const t = meet(edge, side);
            if (t !== null && t < first) first = t;
          }
        }
        if (first <= 1 + 1e-12) {
          const [[ax, ay], [bx, by]] = edge;
          return [ax + first * (bx - ax), ay + first * (by - ay)];
        }
      }
    }
  }
  return null;
}
