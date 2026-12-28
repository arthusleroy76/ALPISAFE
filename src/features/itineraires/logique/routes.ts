/**
 * Liste commune des itinéraires en ligne. Le GPX est dans `route-gpx.ts`, à part : il pèse sur « Préparer ».
 * Le tri ne dit rien de la qualité d'un tracé : seule la distance compte.
 */
import { OLD_AFTER_YEARS } from "@/features/preparation-sorties/logique/sortie/rating";
import { haversineM } from "@/shared/trace/stats";
import type { RouteSummary } from "./c2c";
import { setOf } from "./official-sets";
import { fr } from "@/shared/i18n/fr";
import type { RouteSource } from "@/shared/validation/links";
import { distanceToBboxM } from "@/shared/geo/geo";
import { isDay } from "@/shared/validation/read";

export { ROUTES_WARNING, routeWarning } from "./warning";

/** Sources dont la date est celle d’une fiche ou d’une couche, pas d’un passage sur place. */
export const isDatedLayer = (source: string) => source === "ch" || source === "off" || source === "osm-way";

/** La date d'une source, avec son sens : pour un sentier officiel, fiche, jeu entier ou couche. */
export const modifiedLabel = (source: RouteSource, id: number, date: string): string =>
  source === "off" ? (setOf(id)?.dated(date) ?? fr.routes.modified.off(date)) : fr.routes.modified[source](date);

/** Itinéraires gardés par source et par recherche. */
export const MAX_PER_SOURCE = 50;

export type NearRoute = RouteSummary & { distanceM: number };

function distance(route: RouteSummary, center: { lat: number; lng: number }): number {
  if (route.source === "osm" || route.source === "osm-way" || (route.source === "off" && route.bbox)) return route.bbox ? distanceToBboxM(center, route.bbox) : Number.POSITIVE_INFINITY;
  return route.at ? haversineM({ lat: center.lat, lon: center.lng }, route.at) : Number.POSITIVE_INFINITY;
}

/** Les listes des sources, chacune triée par distance puis plafonnée, et le tout trié ; sans position en dernier. */
export function routesNear(lists: RouteSummary[][], center: { lat: number; lng: number }): NearRoute[] {
  const byDistance = (a: NearRoute, b: NearRoute) => a.distanceM - b.distanceM;
  return lists
    .flatMap((list) => list.map((route) => ({ ...route, distanceM: distance(route, center) })).sort(byDistance).slice(0, MAX_PER_SOURCE))
    .sort(byDistance);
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
