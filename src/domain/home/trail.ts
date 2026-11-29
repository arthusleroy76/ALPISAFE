import type { Relief } from "./relief";

/**
 * Trace de l'accueil : cheminement au moindre coût sur le relief cuit, d'un point de passage au suivant.
 * Il évite les parois, garde une pente de marche et part en lacets quand ça monte trop droit.
 * ILLUSTRATION : ni itinéraire ni voie ; le modèle de terrain ignore crevasses, séracs et chutes de pierres.
 * Sans import à l'exécution : `scripts/make-trace.mjs` lit aussi ce fichier.
 */
export type Waypoint = [number, number]; // u d'ouest en est, v du nord au sud, de 0 à 1

/** De la Barre des Écrins à la Meije. Après modification : `node scripts/make-trace.mjs`. */
export const TRAIL_WAYPOINTS: Waypoint[] = [[0.497, 0.578], [0.348, 0.206]];

const MOVES = [
  [1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [-1, 2], [-1, 1], [-2, 1],
  [-1, 0], [-2, -1], [-1, -1], [-1, -2], [0, -1], [1, -2], [1, -1], [2, -1],
];
/** Pente confortable le long du chemin (35 %) : au-delà le coût grimpe très vite, d'où les lacets. */
const GRADE = 0.3;
/** Pente du terrain au-delà de laquelle on paie : environ 33°. */
const STEEP = 0.65;
const STEEP_WEIGHT = 20;
/** Un changement de direction coûte quelques dizaines de mètres : de longues traversées, pas des dents de scie. */
const TURN = 0.03;

type Entry = [priority: number, cost: number, state: number];

function push(queue: Entry[], entry: Entry) {
  let i = queue.push(entry) - 1;
  for (let up = (i - 1) >> 1; i > 0 && queue[up][0] > entry[0]; up = (i - 1) >> 1) {
    queue[i] = queue[up];
    i = up;
  }
  queue[i] = entry;
}

function pop(queue: Entry[]): Entry {
  const top = queue[0];
  const last = queue.pop()!;
  if (queue.length === 0) return top;
  let i = 0;
  for (let child = 1; child < queue.length; child = 2 * i + 1) {
    if (child + 1 < queue.length && queue[child + 1][0] < queue[child][0]) child += 1;
    if (queue[child][0] >= last[0]) break;
    queue[i] = queue[child];
    i = child;
  }
  queue[i] = last;
  return top;
}

export function findTrail({ cols, rows, heights, width, depth }: Relief, waypoints: Waypoint[]): Waypoint[] {
  const cellWidth = (width * 1000) / (cols - 1);
  const cellDepth = (depth * 1000) / (rows - 1);
  const height = (c: number, r: number) => heights[Math.min(rows - 1, Math.max(0, r)) * cols + Math.min(cols - 1, Math.max(0, c))];
  const between = (c: number, r: number) =>
    (height(Math.floor(c), Math.floor(r)) + height(Math.ceil(c), Math.floor(r)) + height(Math.floor(c), Math.ceil(r)) + height(Math.ceil(c), Math.ceil(r))) / 4;
  const slope = Float32Array.from({ length: cols * rows }, (_, i) => {
    const [c, r] = [i % cols, Math.floor(i / cols)];
    return Math.hypot((height(c + 1, r) - height(c - 1, r)) / (2 * cellWidth), (height(c, r + 1) - height(c, r - 1)) / (2 * cellDepth));
  });

  /** Plus court chemin entre deux cases ; l'état retient la direction d'arrivée pour compter les virages. */
  function segment(from: number, to: number): number[] {
    if (from === to) return [from];
    const best = new Float64Array(cols * rows * 16).fill(Number.POSITIVE_INFINITY);
    const came = new Int32Array(cols * rows * 16).fill(-1);
    const queue: Entry[] = [];
    const visit = (cell: number, d: number, spent: number, parent: number) => {
      const [c, r] = [cell % cols, Math.floor(cell / cols)];
      const [dc, dr] = MOVES[d];
      if (c + dc < 0 || c + dc >= cols || r + dr < 0 || r + dr >= rows) return;
      const next = cell + dr * cols + dc;
      const length = Math.hypot(dc * cellWidth, dr * cellDepth);
      const middle = between(c + dc / 2, r + dr / 2);
      const grade = (Math.abs(middle - heights[cell]) + Math.abs(heights[next] - middle)) / length;
      const excess = Math.max(0, (slope[cell] + slope[next]) / 2 - STEEP);
      const cost = spent + (length / 1000) * (1 + (grade / GRADE) ** 4) * (1 + STEEP_WEIGHT * excess ** 2);
      const state = next * 16 + d;
      if (cost >= best[state]) return;
      best[state] = cost;
      came[state] = parent;
      // Le reste à vol d'oiseau ne surestime jamais : la recherche vise l'arrivée sans rater le meilleur passage.
      const left = Math.hypot(((next % cols) - (to % cols)) * cellWidth, (Math.floor(next / cols) - Math.floor(to / cols)) * cellDepth) / 1000;
      push(queue, [cost + left, cost, state]);
    };
    for (let d = 0; d < 16; d += 1) visit(from, d, 0, -1);
    while (queue.length > 0) {
      const [, cost, state] = pop(queue);
      if (cost > best[state]) continue;
      const cell = Math.floor(state / 16);
      if (cell === to) {
        const path: number[] = [];
        for (let s = state; s >= 0; s = came[s]) path.push(Math.floor(s / 16));
        return [from, ...path.reverse()];
      }
      for (let d = 0; d < 16; d += 1) visit(cell, d, cost + (d === state % 16 ? 0 : TURN), state);
    }
    throw new Error("trace : aucun passage entre deux points");
  }

  const stops = waypoints.map(([u, v]) => Math.round(v * (rows - 1)) * cols + Math.round(u * (cols - 1)));
  const cells = [stops[0], ...stops.slice(1).flatMap((to, i) => segment(stops[i], to).slice(1))];
  return cells.map((cell) => [(cell % cols) / (cols - 1), Math.floor(cell / cols) / (rows - 1)]);
}
