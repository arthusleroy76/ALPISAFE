/**
 * Les altitudes d'un fichier en face de celles du relief, aux mêmes points. Aucun seuil : les deux chiffres et
 * leurs écarts sont donnés tels quels, sans dire lequel a raison.
 */
import type { ParsedGpx, TrackPoint, TrackSegment } from "@/shared/gpx/types";
import { climbAlong, haversineM, type Climb } from "./stats";

export type Spot = { meters: number; km: number };

export type AltitudeComparison = {
  file: "absent" | "zeros" | "partial" | "complete";
  points: number;
  missingFile: number;
  /** Plus long pas entre deux points d'un même segment, au kilomètre où il commence. */
  interval: Spot | null;
  relief:
    | { status: "unread"; missing: number }
    | {
        status: "read";
        /** `null` : le fichier n'a rien à comparer. */
        climb: { file: Climb; relief: Climb } | null;
        maxGap: Spot | null;
        /** Dénivelé du relief sur tous les points. */
        all: Climb;
      };
};

export type Elevations = Array<Array<number | null>>;

const fileEleOf = (point: TrackPoint) => (point.fileEle === undefined ? point.ele : point.fileEle);
const lastClimb = (segments: TrackSegment[]): Climb => climbAlong(segments).at(-1) ?? { ascentM: 0, descentM: 0 };
const withEle = (segments: TrackSegment[], ele: (segment: number, point: number) => number | null): TrackSegment[] =>
  segments.map((segment, s) => ({ ...segment, points: segment.points.map((point, i) => ({ ...point, ele: ele(s, i) })) }));

export function compareAltitudes(segments: TrackSegment[], relief: Elevations): AltitudeComparison {
  let distanceM = 0;
  let interval: Spot | null = null;
  let maxGap: Spot | null = null;
  let points = 0;
  let missingFile = 0;
  let missingRelief = 0;
  let onlyZeros = true;
  segments.forEach((segment, s) => {
    segment.points.forEach((point, i) => {
      points += 1;
      if (i > 0) {
        const step = haversineM(segment.points[i - 1], point);
        if (!interval || step > interval.meters) interval = { meters: step, km: distanceM / 1000 };
        distanceM += step;
      }
      const file = fileEleOf(point);
      const read = relief[s][i];
      if (file === null) missingFile += 1;
      else if (file !== 0) onlyZeros = false;
      if (read === null) missingRelief += 1;
      else if (file !== null && (!maxGap || Math.abs(file - read) > maxGap.meters)) maxGap = { meters: Math.abs(file - read), km: distanceM / 1000 };
    });
  });

  const file = missingFile === points ? "absent" : onlyZeros ? "zeros" : missingFile > 0 ? "partial" : "complete";
  const base = { file, points, missingFile, interval } as const;
  if (missingRelief > 0) return { ...base, relief: { status: "unread", missing: missingRelief } };

  const comparable = file === "partial" || file === "complete";
  const both = (value: (point: TrackPoint, s: number, i: number) => number | null) =>
    lastClimb(withEle(segments, (s, i) => (fileEleOf(segments[s].points[i]) === null ? null : value(segments[s].points[i], s, i))));
  return {
    ...base,
    relief: {
      status: "read",
      climb: comparable ? { file: both(fileEleOf), relief: both((_, s, i) => relief[s][i]) } : null,
      maxGap: comparable ? maxGap : null,
      all: lastClimb(withEle(segments, (s, i) => relief[s][i])),
    },
  };
}

export function withReliefAltitudes(gpx: ParsedGpx, relief: Elevations): ParsedGpx {
  const segments = gpx.segments.map((segment, s) => ({ ...segment, points: segment.points.map((point, i) => ({ ...point, ele: relief[s][i], fileEle: fileEleOf(point) })) }));
  return { ...gpx, segments, altitudes: "relief" };
}

export function withFileAltitudes({ altitudes, ...gpx }: ParsedGpx): ParsedGpx {
  if (!altitudes) return gpx;
  const segments = gpx.segments.map((segment) => ({ ...segment, points: segment.points.map(({ fileEle, ...point }) => ({ ...point, ele: fileEle === undefined ? point.ele : fileEle })) }));
  return { ...gpx, segments };
}
