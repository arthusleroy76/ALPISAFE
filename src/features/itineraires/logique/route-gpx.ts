/** Le GPX d'un itinéraire en ligne, qui garde sa provenance. */
import type { ParsedGpx, RouteOrigin, TrackSegment } from "@/shared/gpx/types";
import { buildGpx } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import type { RouteDetails } from "./c2c";

/** Un `trkseg` par segment, jamais reliés ; la provenance reste dans le fichier. */
export function routeToGpx(
  details: RouteDetails & { cut?: boolean; gaps?: boolean },
  copied: string,
  elevations: Array<Array<number | null>> = [],
): string {
  const segments: TrackSegment[] = details.segments.map((points, s) => ({
    source: "track",
    name: details.name,
    points: points.map((p, i) => ({ lat: p.lat, lon: p.lon, ele: elevations[s]?.[i] ?? null, time: null })),
  }));
  const origin: RouteOrigin = {
    source: details.source, id: details.id, name: details.name, pageUrl: details.pageUrl, licence: details.licence,
    modified: details.modified, copied, grades: details.grades, cut: details.cut ?? false, gaps: details.gaps ?? false, ...(details.unordered ? { unordered: true } : {}),
    ...(details.authors?.length ? { authors: details.authors } : {}),
  };
  const gpx: ParsedGpx = { name: details.name, segments, waypoints: [], warnings: [], origin };
  return buildGpx({ name: details.name, gpx, checkpoints: [] });
}
