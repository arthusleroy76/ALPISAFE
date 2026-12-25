/** Structures autour d'un tracé ou d'un lieu, à vol d'oiseau, calculées sur l'appareil. */
import { areaAlongTrack, hutsNear, type HutArea } from "@/features/refuges/logique/refuges";
import type { Structure } from "./structure";

export const CORRIDOR_RADII_M = [500, 1000, 3000, 5000] as const;
/** Précision d'une trace GPS et d'un point OpenStreetMap : au-delà, c'est un détour. */
export const ON_ROUTE_M = 150;

export type Nearby = Structure & { distanceM: number; onRoute: boolean };

export const corridorArea = (lines: { lat: number; lon: number }[][], radiusM: number): HutArea | null =>
  areaAlongTrack(lines, radiusM);

export function nearby(structures: Structure[], area: HutArea): Nearby[] {
  return hutsNear(structures, area).map((found) => ({ ...found, onRoute: area.kind === "track" && found.distanceM <= ON_ROUTE_M }));
}
