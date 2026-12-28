/**
 * Via ferrata et ski de randonnée dessinés dans OpenStreetMap : des chemins seuls, hors de toute relation.
 * La cotation n'est reprise que si elle est écrite, telle quelle.
 */
import { haversineM } from "@/shared/trace/stats";
import { LICENCE_URLS, pageUrlOf } from "@/shared/validation/links";
import { boxOf, isDay, number, object, text, type Position, type Raw } from "@/shared/validation/read";
import type { RouteDetails, RouteSummary } from "./c2c";

/** `copiesC2c` : le chemin dit venir de camptocamp. */
export type WaySummary = RouteSummary & { copiesC2c?: boolean };

const lineOf = (way: Raw): Position[] =>
  (Array.isArray(way.geometry) ? way.geometry : []).flatMap((raw) => {
    const [lat, lon] = [number(object(raw).lat), number(object(raw).lon)];
    return lat === null || lon === null ? [] : [{ lat, lon }];
  });

function readWay(way: Raw): { summary: WaySummary; line: Position[] } | null {
  const id = number(way.id);
  const tags = object(way.tags);
  const ferrata = tags.highway === "via_ferrata";
  if (way.type !== "way" || id === null || (!ferrata && tags["piste:type"] !== "skitour")) return null;
  const line = lineOf(way);
  const key = ferrata ? "via_ferrata_scale" : "piste:difficulty";
  const grade = text(tags[key]);
  const kind = ferrata ? "Via ferrata sans nom" : "Trace de ski de randonnée sans nom";
  const summary: WaySummary = {
    source: "osm-way", id, name: [text(tags.ref), text(tags.name)].filter(Boolean).join(" · ") || `${kind} (chemin n° ${id})`,
    activities: [ferrata ? "via_ferrata" : "skitouring"],
    grades: grade ? [{ scale: `${key} (OpenStreetMap)`, value: grade }] : [],
    heightDiffUp: null, elevationMax: null, hasGeometry: line.length > 1, bbox: boxOf([line]), at: null,
    ...(/c2c|camptocamp/i.test(text(tags.source)) ? { copiesC2c: true } : {}),
  };
  return { summary, line };
}

export function parseOverpassWays(json: unknown): WaySummary[] {
  const elements = object(json).elements;
  return (Array.isArray(elements) ? elements : []).flatMap((raw) => {
    const found = readWay(object(raw));
    if (!found) return [];
    const { summary, line } = found;
    const meters = line.reduce((sum, point, i) => (i ? sum + haversineM(line[i - 1], point) : 0), 0);
    return [meters > 0 ? { ...summary, lengthM: meters, lengthFrom: "trace" as const } : summary];
  });
}

export function parseOverpassWay(json: unknown): (RouteDetails & { cut: boolean; gaps: boolean }) | null {
  const elements = object(json).elements;
  const raw = (Array.isArray(elements) ? elements : []).map(object).find((element) => element.type === "way");
  const found = raw && readWay(raw);
  if (!raw || !found) return null;
  const { summary, line } = found;
  const pageUrl = pageUrlOf("osm-way", summary.id);
  const day = text(raw.timestamp).slice(0, 10);
  return {
    ...summary,
    modified: isDay(day) ? day : null,
    pageUrl,
    licence: { name: "ODbL", url: LICENCE_URLS.osm, attributionUrl: pageUrl },
    links: [],
    segments: line.length > 1 ? [line] : [],
    cut: false,
    gaps: false,
  };
}
