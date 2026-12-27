/**
 * Où se trouvent les stations des sources d'Autriche et d'Italie : une boîte par réseau, arrondie vers l'extérieur à
 * partir des positions lues le 27/12/2026. Loin de sa boîte, un réseau n'est ni interrogé ni cité.
 */
import type { Point } from "./forecast";
import { distanceKm, SNOW_MAX_KM } from "./snow";

const BOXES = {
  tyrol: { south: 46.7, north: 47.6, west: 10.15, east: 12.75 },
  geosphere: { south: 46.4, north: 48.6, west: 9.6, east: 16.1 },
  bolzano: { south: 46.2, north: 47.05, west: 10.4, east: 12.4 },
  piemonte: { south: 44.05, north: 46.45, west: 6.7, east: 9.2 },
  trentino: { south: 45.75, north: 46.5, west: 10.5, east: 11.9 },
};

export type CoveredSource = keyof typeof BOXES;

const within = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

export function coversPoint(source: CoveredSource, point: Point) {
  const { south, north, west, east } = BOXES[source];
  return distanceKm(point, { lat: within(point.lat, south, north), lng: within(point.lng, west, east) }) <= SNOW_MAX_KM;
}
