import type { GradientPoint } from "./gradient";
import { decimate, type ProfileSample } from "./profile";

export type ChartBox = { width: number; height: number; left: number; right: number; top: number; bottom: number; include?: number[] };
export type Chart = {
  x: (distance: number) => number;
  y: (elevation: number) => number;
  domain: [number, number];
  total: number;
  /** Un tracé par portion continue : ni les coupures ni les altitudes manquantes ne sont comblées. */
  runs: Array<{ line: string; area: string }>;
  /** Abscisses des coupures entre segments. */
  breaks: number[];
};

const MIN_SPAN_M = 50;
const MAX_DRAWN_POINTS = 900;

export function buildChart(samples: ProfileSample[], box: ChartBox): Chart | null {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const { ele } of samples) {
    if (ele === null) continue;
    min = Math.min(min, ele);
    max = Math.max(max, ele);
  }
  if (min > max) return null;
  min = Math.min(min, ...(box.include ?? []));
  max = Math.max(max, ...(box.include ?? []));

  const spread = Math.max(max - min, MIN_SPAN_M);
  const step = spread > 1200 ? 500 : spread > 500 ? 200 : spread > 200 ? 100 : 50;
  const low = Math.floor(min / step) * step;
  const high = Math.max(Math.ceil(max / step) * step, low + step);
  const total = samples.at(-1)?.d || 1;
  const innerWidth = box.width - box.left - box.right;
  const innerHeight = box.height - box.top - box.bottom;
  const x = (d: number) => box.left + (d / total) * innerWidth;
  const y = (ele: number) => box.top + (1 - (ele - low) / (high - low)) * innerHeight;
  const base = box.top + innerHeight;

  const runs: Chart["runs"] = [];
  const breaks: number[] = [];
  let current: Array<[number, number]> = [];
  const flush = () => {
    if (current.length > 0) {
      const line = current.map(([px, py], i) => `${i === 0 ? "M" : "L"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
      const area = `${line}L${current.at(-1)![0].toFixed(1)} ${base}L${current[0][0].toFixed(1)} ${base}Z`;
      runs.push({ line, area });
      current = [];
    }
  };
  // La décimation garde les extrêmes ; les trous d'altitude restent détectés sur les points d'origine.
  const holes = new Set<number>();
  samples.forEach((sample, i) => {
    if (sample.ele === null) holes.add(i);
  });
  let previous = -1;
  for (const index of decimate(samples, MAX_DRAWN_POINTS)) {
    const sample = samples[index];
    const newSegment = previous >= 0 && samples[previous].seg !== sample.seg;
    let holeBetween = false;
    for (let i = previous + 1; i < index && holes.size > 0; i += 1) if (holes.has(i)) holeBetween = true;
    if (newSegment) {
      flush();
      breaks.push(x(sample.d));
    } else if (holeBetween || sample.ele === null) flush();
    if (sample.ele !== null) current.push([x(sample.d), y(sample.ele)]);
    previous = index;
  }
  flush();
  return { x, y, domain: [low, high], total, runs, breaks };
}

export type GradientRun = { d: string; key: string };

/**
 * Même géométrie que `buildChart`, mais un tracé par tronçon de raideur constante : coupe en plus aux changements
 * de classe. `steepness` est aligné sur `samples` (voir `trackSteepness`). Les points sans classe ne sont pas
 * dessinés (profil trop court ou sans altitude).
 */
export function buildGradientRuns(
  samples: ProfileSample[],
  chart: Chart,
  steepness: Array<GradientPoint | null>,
  maxPoints = MAX_DRAWN_POINTS,
): GradientRun[] {
  const runs: GradientRun[] = [];
  let current: Array<[number, number]> = [];
  let currentKey: string | null = null;
  let previousIndex = -1;
  const flush = () => {
    if (current.length > 1 && currentKey) runs.push({ d: toPath(current), key: currentKey });
    current = [];
  };
  for (const index of decimate(samples, maxPoints)) {
    const sample = samples[index];
    if (sample.ele === null) {
      flush();
      currentKey = null;
      previousIndex = index;
      continue;
    }
    const point: [number, number] = [chart.x(sample.d), chart.y(sample.ele)];
    const steep = steepness[index];
    if (previousIndex >= 0 && samples[previousIndex].seg !== sample.seg) {
      flush();
      currentKey = null;
    }
    if (steep && steep.class.key !== currentKey) {
      if (current.length > 0) current.push(point);
      flush();
      currentKey = steep.class.key;
    }
    current.push(point);
    previousIndex = index;
  }
  flush();
  return runs;
}

function toPath(points: Array<[number, number]>): string {
  return points.map(([px, py], i) => `${i === 0 ? "M" : "L"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
}
