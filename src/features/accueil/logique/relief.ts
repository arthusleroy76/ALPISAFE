/** Relief cuit pour l'accueil : une petite grille d'altitudes stockée en différences entières. Sans import :
 * le script `scripts/make-relief.mjs` lit aussi ce fichier. */
export type ReliefData = {
  cols: number;
  rows: number;
  /** [ouest, sud, est, nord] en degrés. La ligne 0 est au nord, la colonne 0 à l'ouest. */
  bounds: [number, number, number, number];
  base: number;
  deltas: number[];
  place: string;
  source: string;
  generated: string;
};

export type Relief = {
  cols: number;
  rows: number;
  /** Largeur (est-ouest) et profondeur (nord-sud) au sol, en kilomètres. */
  width: number;
  depth: number;
  /** Altitudes en mètres, ligne par ligne. */
  heights: Float32Array;
  min: number;
  max: number;
};

const KM_PER_DEGREE = 111.195;
/** Point précédent dans le fichier : à gauche, ou au-dessus en début de ligne. */
const previousIndex = (i: number, cols: number) => (i % cols === 0 ? i - cols : i - 1);

export function encodeHeights(heights: ArrayLike<number>, cols: number): Pick<ReliefData, "base" | "deltas"> {
  const rounded = Array.from(heights, Math.round);
  return {
    base: rounded[0] ?? 0,
    deltas: rounded.map((value, i) => (i === 0 ? 0 : value - rounded[previousIndex(i, cols)])),
  };
}

export function decodeRelief({ cols, rows, bounds, base, deltas }: ReliefData): Relief {
  if (cols < 2 || rows < 2 || deltas.length !== cols * rows) throw new Error("relief : grille incomplète");
  const heights = new Float32Array(cols * rows);
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < heights.length; i += 1) {
    heights[i] = (i === 0 ? base : heights[previousIndex(i, cols)]) + deltas[i];
    min = Math.min(min, heights[i]);
    max = Math.max(max, heights[i]);
  }
  const [west, south, east, north] = bounds;
  const latitude = (((south + north) / 2) * Math.PI) / 180;
  return { cols, rows, heights, min, max, width: (east - west) * KM_PER_DEGREE * Math.cos(latitude), depth: (north - south) * KM_PER_DEGREE };
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Altitude interpolée ; `u` va d'ouest en est et `v` du nord au sud, de 0 à 1. */
export function heightAt({ cols, rows, heights }: Relief, u: number, v: number): number {
  const x = clamp(u) * (cols - 1);
  const y = clamp(v) * (rows - 1);
  const col = Math.min(cols - 2, Math.floor(x));
  const row = Math.min(rows - 2, Math.floor(y));
  const fx = x - col;
  const fy = y - row;
  const at = (c: number, r: number) => heights[r * cols + c];
  return (at(col, row) * (1 - fx) + at(col + 1, row) * fx) * (1 - fy) + (at(col, row + 1) * (1 - fx) + at(col + 1, row + 1) * fx) * fy;
}

/** Altitude sur la surface réellement dessinée : chaque maille est coupée en deux triangles (voir `terrainGeometry`). */
export function surfaceHeightAt({ cols, rows, heights }: Relief, u: number, v: number): number {
  const x = clamp(u) * (cols - 1);
  const y = clamp(v) * (rows - 1);
  const col = Math.min(cols - 2, Math.floor(x));
  const row = Math.min(rows - 2, Math.floor(y));
  const fx = x - col;
  const fy = y - row;
  const i = row * cols + col;
  // Sans tableau intermédiaire : la ligne de crête de l'accueil appelle ceci des milliers de fois par image.
  const nw = heights[i], ne = heights[i + 1], sw = heights[i + cols], se = heights[i + cols + 1];
  return fx + fy <= 1 ? nw + (ne - nw) * fx + (sw - nw) * fy : se + (sw - se) * (1 - fx) + (ne - se) * (1 - fy);
}

/** Premier point du terrain traversé par un rayon (coordonnées de la scène), ou rien : sert à la souris. */
export function groundHit(relief: Relief, origin: [number, number, number], direction: [number, number, number], exaggeration: number): [number, number, number] | null {
  const norm = Math.hypot(...direction) || 1;
  for (let s = 0; s < 90; s += 0.12) {
    const x = origin[0] + (direction[0] / norm) * s;
    const y = origin[1] + (direction[1] / norm) * s;
    const z = origin[2] + (direction[2] / norm) * s;
    const u = x / relief.width + 0.5;
    const v = z / relief.depth + 0.5;
    if (u < 0 || u > 1 || v < 0 || v > 1) continue;
    const ground = ((heightAt(relief, u, v) - relief.min) / 1000) * exaggeration;
    if (y <= ground) return [x, ground, z];
  }
  return null;
}

/** Position dans la scène, en kilomètres : x vers l'est, y vers le haut, z vers le sud. */
export function toWorld(relief: Relief, u: number, v: number, exaggeration: number): [number, number, number] {
  return [(u - 0.5) * relief.width, ((heightAt(relief, u, v) - relief.min) / 1000) * exaggeration, (v - 0.5) * relief.depth];
}
