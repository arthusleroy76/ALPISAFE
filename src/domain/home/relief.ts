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

/** Position dans la scène, en kilomètres : x vers l'est, y vers le haut, z vers le sud. */
export function toWorld(relief: Relief, u: number, v: number, exaggeration: number): [number, number, number] {
  return [(u - 0.5) * relief.width, ((heightAt(relief, u, v) - relief.min) / 1000) * exaggeration, (v - 0.5) * relief.depth];
}
