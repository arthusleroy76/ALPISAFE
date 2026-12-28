/**
 * Fermetures et déviations des chemins suisses signalées à Suisse Rando (`ch.astra.wanderland-sperrungen_umleitungen`).
 * Le texte est celui de la source, en entier. Une liste vide ne dit rien de l'état d'un chemin.
 */
import { haversineM } from "@/shared/trace/stats";
import { number, object, text, type Position } from "@/shared/validation/read";

export const CLOSURES_LAYER = "ch.astra.wanderland-sperrungen_umleitungen";
/** En deçà, le signalement est listé comme proche du tracé ; au-delà, il est seulement compté. */
export const NEAR_TRACE_M = 100;

type Wording = { type: string; title: string; duration: string; reason: string; abstract: string };
export type Closure = Wording & {
  id: number;
  provider: string;
  /** Texte d'origine : les traductions de la source ne concordent pas toujours. */
  german: Wording;
  link: string;
  /** Page citée par la source, quand elle en donne une. */
  more: string | null;
  lines: Position[][];
};

const wording = (p: Record<string, unknown>, lang: "fr" | "de"): Wording => ({
  type: text(p[`sperrungen_type_${lang}`]), title: text(p[`title_${lang}`]), duration: text(p[`duration_${lang}`]),
  reason: text(p[`reason_${lang}`]), abstract: text(p[`abstract_${lang}`]),
});

function readLines(geometry: unknown): Position[][] {
  const { type, coordinates } = object(geometry);
  const lines = type === "LineString" ? [coordinates] : type === "MultiLineString" && Array.isArray(coordinates) ? coordinates : [];
  return lines.flatMap((line) => {
    if (!Array.isArray(line)) return [];
    const points = line.flatMap((raw) => {
      const [lon, lat] = Array.isArray(raw) ? [number(raw[0]), number(raw[1])] : [null, null];
      return lat === null || lon === null ? [] : [{ lat, lon }];
    });
    return points.length ? [points] : [];
  });
}

/** `null` : réponse illisible, jamais « aucune fermeture ». Un seul signalement sans contour lisible suffit. */
export function parseClosures(json: unknown): Closure[] | null {
  const results = object(json).results;
  if (!Array.isArray(results)) return null;
  const closures: Closure[] = [];
  for (const result of results) {
    const { featureId, id, geometry, properties } = object(result);
    const own = number(featureId ?? id);
    const lines = readLines(geometry);
    if (own === null || !lines.length) return null;
    const p = object(properties);
    const more = text(p.url1_link_fr);
    closures.push({
      id: own, ...wording(p, "fr"), german: wording(p, "de"), provider: text(p.content_provider_fr), lines,
      link: `https://map.geo.admin.ch/?${CLOSURES_LAYER}=${own}&lang=fr`,
      more: more.startsWith("https://") ? more : null,
    });
  }
  return closures;
}

const METERS_PER_DEGREE = 111_320;

function toSegmentM(p: Position, a: Position, b: Position): number {
  const k = Math.cos((p.lat * Math.PI) / 180);
  const [ax, ay] = [(a.lon - p.lon) * k, a.lat - p.lat];
  const [dx, dy] = [(b.lon - a.lon) * k, b.lat - a.lat];
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy) * METERS_PER_DEGREE;
}

/** Un point de `points` à moins de `meters` d'une des lignes. */
const touches = (points: Position[], lines: Position[][], meters: number) =>
  points.some((p) => lines.some((line) =>
    line.length === 1 ? haversineM(p, line[0]) <= meters : line.some((b, i) => i > 0 && toSegmentM(p, line[i - 1], b) <= meters)));

export function closuresNear(closures: Closure[], trace: Position[][], meters = NEAR_TRACE_M): { near: Closure[]; farther: number } {
  const near = closures.filter(({ lines }) => {
    const all = lines.flat();
    const margin = (meters / METERS_PER_DEGREE) * 2;
    const [south, north] = [Math.min(...all.map((p) => p.lat)) - margin, Math.max(...all.map((p) => p.lat)) + margin];
    const [west, east] = [Math.min(...all.map((p) => p.lon)) - margin, Math.max(...all.map((p) => p.lon)) + margin];
    // Les segments de la trace hors du rectangle du signalement ne sont pas comparés.
    const around = trace.map((line) => line.filter((_, i) => [line[i - 1], line[i], line[i + 1]].some((p) => p && p.lat >= south && p.lat <= north && p.lon >= west && p.lon <= east)));
    // Dans les deux sens : une ligne peu détaillée peut passer entre deux points de l'autre.
    return around.some((line) => line.length > 0 && (touches(line, lines, meters) || touches(all, [line], meters)));
  });
  return { near, farther: closures.length - near.length };
}
