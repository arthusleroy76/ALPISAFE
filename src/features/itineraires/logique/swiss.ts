/**
 * La Suisse à pied (`ch.astra.wanderland`, geo.admin.ch) : itinéraires officiels nommés, sous Opendata BY.
 * La liste arrive sans géométrie ni valeur chiffrée ; le tracé n'est demandé que pour l'itinéraire choisi.
 */
import { haversineM } from "@/shared/trace/stats";
import { boxOf, isDay, number, object, text, type Position } from "@/shared/validation/read";
import { LICENCE_URLS, pageUrlOf, swissFeatureId } from "@/shared/validation/links";
import type { RouteDetails, RouteSummary } from "./c2c";

export const SWISS_LAYER = "ch.astra.wanderland";
const SUISSEMOBILE = "https://schweizmobil.ch/fr/suisse-a-pied";

/** « 27.03 » : itinéraire 27, étape 3 ; « 186.00 » : itinéraire entier. */
function read(raw: unknown): RouteSummary | null {
  const item = object(raw);
  const [, route, stage] = /^([1-9]\d{0,6})\.(\d{2})$/.exec(String(item.featureId ?? item.id ?? "")) ?? [];
  const title = text(object(item.properties).chmobil_title ?? object(item.attributes).chmobil_title);
  if (!route || !title) return null;
  const step = Number(stage) ? `étape ${Number(stage)}` : "";
  return {
    source: "ch", id: Number(route) * 100 + Number(stage), name: [route, step, title].filter(Boolean).join(" · "),
    activities: ["hiking"], grades: [], heightDiffUp: null, elevationMax: null, hasGeometry: true, bbox: null, at: null,
  };
}

/** `null` : réponse illisible, à ne pas confondre avec une zone sans itinéraire. */
export function parseSwissList(json: unknown): RouteSummary[] | null {
  const results = object(json).results;
  return Array.isArray(results) ? results.map(read).filter((route): route is RouteSummary => route !== null) : null;
}

/** « État d'actualité 25.02.2026 », lu dans la légende de la couche : la date du jeu, pas celle d'un passage sur place. */
export function parseSwissDate(legend: string): string | null {
  const [, day, month, year] = /actualit[^0-9]*(?:&#39;[^0-9]*)?(\d{2})\.(\d{2})\.(\d{4})/.exec(legend) ?? [];
  const iso = `${year}-${month}-${day}`;
  return year && isDay(iso) ? iso : null;
}

function readLine(value: unknown): Position[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw) => {
    const [lon, lat] = Array.isArray(raw) ? [number(raw[0]), number(raw[1])] : [null, null];
    return lat === null || lon === null ? [] : [{ lat, lon }];
  });
}

const JOIN_M = 10;
const joins = (a: Position[], b: Position[]) => [a[0], a[a.length - 1]].some((p) => [b[0], b[b.length - 1]].some((q) => haversineM(p, q) <= JOIN_M));

export function parseSwissRoute(json: unknown, modified: string | null): (RouteDetails & { cut: boolean; gaps: boolean }) | null {
  const feature = object(object(json).feature);
  const summary = read(feature);
  if (!summary) return null;
  const { type, coordinates } = object(feature.geometry);
  const lines = type === "LineString" ? [coordinates] : type === "MultiLineString" && Array.isArray(coordinates) ? coordinates : [];
  const segments = lines.map(readLine).filter((line) => line.length > 0);
  const pageUrl = pageUrlOf("ch", summary.id);
  const [route, stage] = swissFeatureId(summary.id).split(".").map(Number);
  return {
    ...summary,
    hasGeometry: segments.length > 0,
    bbox: boxOf(segments),
    modified,
    pageUrl,
    licence: { name: "Opendata BY", url: LICENCE_URLS.ch, attributionUrl: pageUrl },
    links: [
      { label: "Itinéraire sur SuisseMobile", url: `${SUISSEMOBILE}/route-${route}` },
      ...(stage ? [{ label: "Étape sur SuisseMobile", url: `${SUISSEMOBILE}/route-${route}/etape-${stage}` }] : []),
    ],
    segments,
    cut: false,
    // Les parties d’une même ligne se touchent : seul un écart fait un tracé discontinu.
    gaps: segments.some((line, i) => i > 0 && !joins(segments[i - 1], line)),
  };
}
