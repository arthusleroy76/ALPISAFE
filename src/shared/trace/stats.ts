import type { TrackPoint, TrackSegment } from "@/shared/gpx/types";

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

export type Climb = { ascentM: number; descentM: number };

/**
 * Dénivelé cumulé à chaque point, dans l'ordre du profil. La référence repart à chaque segment et après
 * chaque trou d'altitude ; une variation sous le seuil est tenue pour du bruit.
 */
export function climbAlong(segments: TrackSegment[], threshold = 5): Climb[] {
  const along: Climb[] = [];
  let ascentM = 0;
  let descentM = 0;
  for (const segment of segments) {
    let reference: number | null = null;
    for (const { ele } of segment.points) {
      if (ele === null) reference = null;
      else if (reference === null) reference = ele;
      else if (Math.abs(ele - reference) >= threshold) {
        if (ele > reference) ascentM += ele - reference;
        else descentM += reference - ele;
        reference = ele;
      }
      along.push({ ascentM, descentM });
    }
  }
  return along;
}

export function computeStats(segments: TrackSegment[], threshold = 5): TrackStats {
  let distanceM = 0;
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let pointCount = 0;
  let withElevation = 0;

  for (const segment of segments) {
    segment.points.forEach((point, i) => {
      pointCount += 1;
      if (i > 0) distanceM += haversineM(segment.points[i - 1], point);
      if (point.ele === null) return;
      withElevation += 1;
      min = Math.min(min, point.ele);
      max = Math.max(max, point.ele);
    });
  }
  const climb = climbAlong(segments, threshold).at(-1) ?? { ascentM: 0, descentM: 0 };

  const elevation: ElevationCoverage = withElevation === 0 ? "absent" : withElevation === pointCount ? "complete" : "partial";
  const known = elevation !== "absent";
  return {
    distanceM,
    ascentM: known ? climb.ascentM : null,
    descentM: known ? climb.descentM : null,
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
