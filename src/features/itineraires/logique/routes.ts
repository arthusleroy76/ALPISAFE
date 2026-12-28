/**
 * Liste commune des itinéraires en ligne, et GPX qui garde leur provenance.
 * Le tri ne dit rien de la qualité d'un tracé : seule la distance compte.
 */
import type { ParsedGpx, RouteOrigin, TrackSegment } from "@/shared/gpx/types";
import { buildGpx } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { OLD_AFTER_YEARS } from "@/features/preparation-sorties/logique/sortie/rating";
import { haversineM } from "@/shared/trace/stats";
import type { RouteDetails, RouteSummary } from "./c2c";
import { distanceToBboxM } from "@/shared/geo/geo";
import { isDay } from "@/shared/validation/read";

export { ROUTES_WARNING, routeWarning } from "./warning";

/** Itinéraires gardés par source et par recherche. */
export const MAX_PER_SOURCE = 50;

export type NearRoute = RouteSummary & { distanceM: number };

function distance(route: RouteSummary, center: { lat: number; lng: number }): number {
  if (route.source === "osm" || route.source === "osm-way") return route.bbox ? distanceToBboxM(center, route.bbox) : Number.POSITIVE_INFINITY;
  return route.at ? haversineM({ lat: center.lat, lon: center.lng }, route.at) : Number.POSITIVE_INFINITY;
}

/** Les listes des sources, plafonnées chacune puis triées par distance au centre ; sans position en dernier. */
export function routesNear(lists: RouteSummary[][], center: { lat: number; lng: number }): NearRoute[] {
  return lists
    .flatMap((list) => list.slice(0, MAX_PER_SOURCE))
    .map((route) => ({ ...route, distanceM: distance(route, center) }))
    .sort((a, b) => a.distanceM - b.distanceM);
}

/**
 * `max` itinéraires au plus, à parts égales entre les sources : des sentiers proches ne chassent pas toute l'autre source.
 * Une place qu'une source ne remplit pas revient à la plus proche des autres. L'ordre par distance est gardé.
 */
export function shortList(routes: NearRoute[], max: number): NearRoute[] {
  const sources = [...new Set(routes.map((route) => route.source))];
  const share = Math.floor(max / (sources.length || 1));
  const kept = new Set(sources.flatMap((source) => routes.filter((route) => route.source === source).slice(0, share)));
  for (const route of routes) {
    if (kept.size >= max) break;
    kept.add(route);
  }
  return routes.filter((route) => kept.has(route));
}

/** Vrai quand la dernière modification date de `OLD_AFTER_YEARS` ans ou plus. */
export function isOld(modified: string | null, thisYear: number): boolean {
  const year = Number(modified?.slice(0, 4));
  return Number.isInteger(year) && year > 1900 && thisYear - year >= OLD_AFTER_YEARS;
}

const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** « 6 novembre 2020 » ; `null` pour un jour absent ou impossible, qui ne doit jamais faire tomber l'écran. */
export function sourceDay(day: string | null): string | null {
  return isDay(day) ? DAY.format(new Date(`${day}T00:00:00Z`)).replace(/^1 /, "1er ") : null;
}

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
    modified: details.modified, copied, grades: details.grades, cut: details.cut ?? false, gaps: details.gaps ?? false,
    ...(details.authors?.length ? { authors: details.authors } : {}),
  };
  const gpx: ParsedGpx = { name: details.name, segments, waypoints: [], warnings: [], origin };
  return buildGpx({ name: details.name, gpx, checkpoints: [] });
}
