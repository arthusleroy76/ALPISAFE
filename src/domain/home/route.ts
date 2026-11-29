import trace from "@/design/trace-ecrins.json";
import { surfaceHeightAt, type Relief } from "./relief";
import type { Waypoint } from "./trail";

/** Fil rouge de l'accueil : la trace calculée (`trail.ts`), posée sur le relief affiché. ILLUSTRATION, pas un itinéraire. */
/* Hauteurs accentuées pour le dessin (la légende de l’accueil le dit). */
export const EXAGGERATION = 1.35;
/** Hauteur du fil au-dessus du sol affiché, en kilomètres : de quoi ne pas s'y enfoncer entre deux points. */
export const THREAD_LIFT = 0.014;
const SPACING = 0.02;

export type RoutePoint = { u: number; v: number; elevation: number; position: [number, number, number] };

/** Trace cuite par `scripts/make-trace.mjs` : les cases traversées, dans l'ordre. */
export function bakedTrail({ cols, rows }: Relief): Waypoint[] {
  if (trace.cols !== cols || trace.rows !== rows) throw new Error("trace : cuite pour un autre relief");
  return trace.cells.map((cell) => [(cell % cols) / (cols - 1), Math.floor(cell / cols) / (rows - 1)]);
}

/** Arrondit les angles de la grille (méthode de Chaikin) sans déplacer les extrémités. */
export function smoothTrail(points: Waypoint[], passes = 2): Waypoint[] {
  let line = points;
  for (let pass = 0; pass < passes; pass += 1) {
    const mix = (a: Waypoint, b: Waypoint, t: number): Waypoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const inner = line.slice(1).flatMap((point, i) => [mix(line[i], point, 0.25), mix(line[i], point, 0.75)]);
    line = [line[0], ...inner, line[line.length - 1]];
  }
  return line;
}

/** Le fil suit exactement le relief : un point tous les 25 m au plus, à `lift` km de la surface dessinée. */
export function drapedRoute(relief: Relief, trail: Waypoint[], lift: number, exaggeration: number): RoutePoint[] {
  const line = smoothTrail(trail);
  const dense: Waypoint[] = line.slice(1).flatMap(([u, v], i) => {
    const [fromU, fromV] = line[i];
    const steps = Math.max(1, Math.ceil(Math.hypot((u - fromU) * relief.width, (v - fromV) * relief.depth) / SPACING));
    return Array.from({ length: steps }, (_, k): Waypoint => [fromU + ((u - fromU) * k) / steps, fromV + ((v - fromV) * k) / steps]);
  });
  dense.push(line[line.length - 1]);
  return dense.map(([u, v]) => {
    const elevation = surfaceHeightAt(relief, u, v);
    const height = ((elevation - relief.min) / 1000) * exaggeration + lift;
    return { u, v, elevation, position: [(u - 0.5) * relief.width, height, (v - 0.5) * relief.depth] };
  });
}

/** Point situé à la part `along` (0 à 1) de la longueur du fil. */
export function pointAlong(route: RoutePoint[], along: number): [number, number, number] {
  const lengths = [0];
  for (let i = 1; i < route.length; i += 1) {
    const [a, b] = [route[i - 1].position, route[i].position];
    lengths.push(lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const wanted = Math.min(1, Math.max(0, along)) * lengths[lengths.length - 1];
  const next = Math.max(1, lengths.findIndex((length) => length >= wanted));
  const [a, b] = [route[next - 1].position, route[next].position];
  const t = (wanted - lengths[next - 1]) / (lengths[next] - lengths[next - 1] || 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
