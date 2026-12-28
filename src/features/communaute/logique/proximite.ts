/** Ce qui, dans le carnet, est près d'un point ou d'une sortie. Ni l'altitude ni l'orientation ne filtrent. */
import { haversineM } from "@/shared/trace/stats";
import type { Observation, Spot } from "./observation";

export const POINT_RADIUS_M = 10_000;
export const OUTING_RADIUS_M = 2_000;
const OUTING_MAX_AGE_MS = 7 * 86_400_000;

export type Near = { observation: Observation; distanceM: number };
type Vertex = { lat: number; lon: number };

/** Distance à un segment, dans le plan local du point : juste à quelques mètres près sur ces longueurs. */
function toSegmentM(point: Spot, a: Vertex, b: Vertex): number {
  const scale = Math.cos((point.lat * Math.PI) / 180);
  const x = (vertex: Vertex) => (vertex.lon - point.lng) * scale;
  const [ax, ay, dx, dy] = [x(a), a.lat - point.lat, x(b) - x(a), b.lat - a.lat];
  const along = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
  return haversineM({ lat: point.lat, lon: point.lng }, { lat: a.lat + along * (b.lat - a.lat), lon: a.lon + along * (b.lon - a.lon) });
}

export const distanceToLinesM = (point: Spot, lines: Vertex[][]) =>
  lines.reduce((best, line) => line.reduce((nearest, vertex, i) => Math.min(nearest, toSegmentM(point, line[i - 1] ?? vertex, vertex)), best), Infinity);

const within = (list: Observation[], radiusM: number, distance: (point: Spot) => number): Near[] =>
  list
    .map((observation) => ({ observation, distanceM: distance(observation.point) }))
    .filter((near) => near.distanceM <= radiusM)
    .sort((a, b) => b.observation.observedAt.localeCompare(a.observation.observedAt));

export const nearPoint = (list: Observation[], point: Spot) =>
  within(list, POINT_RADIUS_M, (at) => haversineM({ lat: at.lat, lon: at.lng }, { lat: point.lat, lon: point.lng }));

/** À moins de 2 km de la trace, ou de son seul point quand il n'y a pas de trait, et de moins de 7 jours. */
export const nearOuting = (list: Observation[], lines: Vertex[][], now: number) =>
  within(list.filter((observation) => now - Date.parse(observation.observedAt) <= OUTING_MAX_AGE_MS), OUTING_RADIUS_M, (at) => distanceToLinesM(at, lines));
