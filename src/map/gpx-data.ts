import type { TrackSegment, Waypoint } from "@/domain/gpx/types";
import { haversineM } from "@/domain/track/stats";

/** En deçà de cette distance, départ et arrivée partagent un seul repère « DA ». */
const SAME_PLACE_M = 30;

const point = (lon: number, lat: number, properties: Record<string, string>): GeoJSON.Feature => ({
  type: "Feature", properties, geometry: { type: "Point", coordinates: [lon, lat] },
});

export const emptyCollection = (): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features: [] });

/** Un trait par segment : une coupure dans le fichier reste une coupure sur la carte. */
export function trackLines(segments: TrackSegment[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: segments.map((segment) => ({
      type: "Feature",
      properties: { source: segment.source },
      geometry: { type: "LineString", coordinates: segment.points.map((p) => [p.lon, p.lat]) },
    })),
  };
}

export function trackMarks(segments: TrackSegment[], waypoints: Waypoint[]): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  const first = segments[0]?.points[0];
  const last = segments.at(-1)?.points.at(-1);
  const closed = first && last && haversineM(first, last) < SAME_PLACE_M;
  if (first) features.push(point(first.lon, first.lat, { kind: "start", label: closed ? "DA" : "D" }));
  if (last && !closed) features.push(point(last.lon, last.lat, { kind: "end", label: "A" }));
  for (const w of waypoints) features.push(point(w.lon, w.lat, { kind: "waypoint", label: w.name ?? "" }));
  return { type: "FeatureCollection", features };
}

/** Tracé en cours de saisie : des lignes droites et des points numérotés. */
export function draftData(points: Array<{ lat: number; lon: number }>): GeoJSON.FeatureCollection {
  const line: GeoJSON.Feature[] = points.length > 1
    ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: points.map((p) => [p.lon, p.lat]) } }]
    : [];
  return { type: "FeatureCollection", features: [...line, ...points.map((p, i) => point(p.lon, p.lat, { label: String(i + 1) }))] };
}

export function cursorData(position: { lon: number; lat: number } | null): GeoJSON.FeatureCollection {
  return { type: "FeatureCollection", features: position ? [point(position.lon, position.lat, {})] : [] };
}
