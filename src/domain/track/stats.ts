import type { TrackPoint, TrackSegment } from "../gpx/types";

export type ElevationCoverage = "complete" | "partial" | "absent";

export type TrackStats = {
  /** Distance calculée sur la sphère entre points successifs, coupures non comptées. */
  distanceM: number;
  ascentM: number | null;
  descentM: number | null;
  minEleM: number | null;
  maxEleM: number | null;
  elevation: ElevationCoverage;
  pointCount: number;
  segmentCount: number;
  /** Variation minimale prise en compte dans le dénivelé, pour filtrer le bruit du GPS. */
  ascentThresholdM: number;
};

export type Bounds = [[number, number], [number, number]];

const EARTH_RADIUS_M = 6_371_008.8;
const radians = (deg: number) => (deg * Math.PI) / 180;

export function haversineM(a: Pick<TrackPoint, "lat" | "lon">, b: Pick<TrackPoint, "lat" | "lon">): number {
  const dLat = radians(b.lat - a.lat);
  const dLon = radians(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeStats(segments: TrackSegment[], threshold = 5): TrackStats {
  let distanceM = 0;
  let ascent = 0;
  let descent = 0;
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let pointCount = 0;
  let withElevation = 0;

  for (const segment of segments) {
    // Référence de dénivelé réinitialisée à chaque segment et à chaque trou d'altitude.
    let reference: number | null = null;
    segment.points.forEach((point, i) => {
      pointCount += 1;
      if (i > 0) distanceM += haversineM(segment.points[i - 1], point);
      if (point.ele === null) {
        reference = null;
        return;
      }
      withElevation += 1;
      min = Math.min(min, point.ele);
      max = Math.max(max, point.ele);
      if (reference === null) {
        reference = point.ele;
        return;
      }
      const delta = point.ele - reference;
      if (Math.abs(delta) >= threshold) {
        if (delta > 0) ascent += delta;
        else descent -= delta;
        reference = point.ele;
      }
    });
  }

  const elevation: ElevationCoverage = withElevation === 0 ? "absent" : withElevation === pointCount ? "complete" : "partial";
  const known = elevation !== "absent";
  return {
    distanceM,
    ascentM: known ? ascent : null,
    descentM: known ? descent : null,
    minEleM: known ? min : null,
    maxEleM: known ? max : null,
    elevation,
    pointCount,
    segmentCount: segments.length,
    ascentThresholdM: threshold,
  };
}

/** Emprise [[ouest, sud], [est, nord]] de tous les points. */
export function trackBounds(segments: TrackSegment[]): Bounds | null {
  let west = 180;
  let south = 90;
  let east = -180;
  let north = -90;
  let seen = false;
  for (const segment of segments) {
    for (const { lat, lon } of segment.points) {
      seen = true;
      west = Math.min(west, lon);
      east = Math.max(east, lon);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
  }
  return seen ? [[west, south], [east, north]] : null;
}
