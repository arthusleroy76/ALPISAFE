import { heightAt, toWorld, type Relief } from "./relief";

/**
 * Fil rouge de l'accueil : une courbe dessinée à la main qui plane au-dessus du relief, de la Barre des Écrins
 * à la Meije. ILLUSTRATION : elle ne suit volontairement aucun chemin ni aucune voie.
 */
export const THREAD_CONTROLS: Array<[number, number]> = [
  [0.497, 0.578], [0.545, 0.628], [0.622, 0.624], [0.692, 0.612], [0.716, 0.545], [0.668, 0.484],
  [0.592, 0.452], [0.545, 0.386], [0.47, 0.35], [0.404, 0.286], [0.348, 0.206],
];

export type RoutePoint = { u: number; v: number; elevation: number; position: [number, number, number] };

/** Courbe de Catmull-Rom passant par les points de contrôle. */
export function sampleSpline(controls: Array<[number, number]>, count: number): Array<[number, number]> {
  const last = controls.length - 1;
  return Array.from({ length: count }, (_, i) => {
    const t = (i / (count - 1)) * last;
    const k = Math.min(last - 1, Math.floor(t));
    const f = t - k;
    const [p0, p1, p2, p3] = [controls[Math.max(0, k - 1)], controls[k], controls[k + 1], controls[Math.min(last, k + 2)]];
    const axis = (a: 0 | 1) =>
      0.5 * (2 * p1[a] + (p2[a] - p0[a]) * f + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * f ** 2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * f ** 3);
    return [axis(0), axis(1)] as [number, number];
  });
}

function movingAverage(values: number[], radius: number): number[] {
  return values.map((_, i) => {
    const from = Math.max(0, i - radius);
    const to = Math.min(values.length, i + radius + 1);
    let sum = 0;
    for (let j = from; j < to; j += 1) sum += values[j];
    return sum / (to - from);
  });
}

/** Le fil épouse de loin le relief : lissé, jamais sous le sol, soulevé de `lift` kilomètres. */
export function drapedRoute(relief: Relief, controls: Array<[number, number]>, count: number, lift: number, exaggeration: number): RoutePoint[] {
  const samples = sampleSpline(controls, count);
  const ground = samples.map(([u, v]) => heightAt(relief, u, v));
  let flight = ground;
  for (let pass = 0; pass < 4; pass += 1) {
    flight = movingAverage(flight, Math.ceil(count / 18)).map((value, i) => Math.max(value, ground[i]));
  }
  flight = movingAverage(flight, Math.ceil(count / 36));
  return samples.map(([u, v], i) => {
    const [x, , z] = toWorld(relief, u, v, exaggeration);
    // Le dernier lissage peut mordre sur la portance, jamais au-delà de 40 % : le fil reste au-dessus du sol.
    const height = Math.max(flight[i], ground[i] - lift * 400);
    return { u, v, elevation: ground[i], position: [x, ((height - relief.min) / 1000) * exaggeration + lift, z] };
  });
}
