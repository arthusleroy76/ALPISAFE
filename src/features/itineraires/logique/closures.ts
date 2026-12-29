/**
 * Fermetures et déviations des chemins suisses signalées à Suisse Rando (`ch.astra.wanderland-sperrungen_umleitungen`).
 * Le texte est celui de la source, en entier. Une liste vide ne dit rien de l'état d'un chemin.
 */
import { isDay, number, object, text, type Position } from "@/shared/validation/read";
import { SWISS_OUTLINE_STEPS } from "./swiss-outline";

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
  /** État de validation écrit par la source (« validé », « provisoire »), ou vide. */
  state: string;
  /** Tronçon fermé. */
  lines: Position[][];
  /** Déviation publiée avec lui. */
  detour: Position[][];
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

/**
 * `null` : réponse illisible, jamais « aucune fermeture ». Un seul signalement sans contour lisible suffit.
 * La source publie le tronçon fermé (`closed_way`) et sa déviation (`detour`) à part, avec le même texte : ils sont réunis.
 */
export function parseClosures(json: unknown): Closure[] | null {
  const results = object(json).results;
  if (!Array.isArray(results)) return null;
  const closures: Closure[] = [];
  const detours: Array<{ key: string; closure: Closure }> = [];
  const keys = new Map<Closure, string>();
  for (const result of results) {
    const { featureId, id, geometry, properties } = object(result);
    const own = number(featureId ?? id);
    const lines = readLines(geometry);
    if (own === null || !lines.length) return null;
    const p = object(properties);
    const more = text(p.url1_link_fr);
    const isDetour = p.label === "detour";
    const closure: Closure = {
      id: own, ...wording(p, "fr"), german: wording(p, "de"), provider: text(p.content_provider_fr),
      link: `https://map.geo.admin.ch/?${CLOSURES_LAYER}=${own}&lang=fr`,
      more: more.startsWith("https://") ? more : null,
      state: text(p.state_validate_fr),
      lines: isDetour ? [] : lines,
      detour: isDetour ? lines : [],
    };
    const key = JSON.stringify([closure.german, closure.provider]);
    if (isDetour) detours.push({ key, closure });
    else {
      keys.set(closure, key);
      closures.push(closure);
    }
  }
  for (const { key, closure } of detours) {
    const closed = closures.find((other) => keys.get(other) === key && !other.detour.length);
    if (closed) closed.detour = closure.detour;
    else closures.push(closure);
  }
  return closures;
}

const RANGE = /^(\d{2})\.(\d{2})\.(\d{4})\s*[–-]\s*(\d{2})\.(\d{2})\.(\d{4})$/;

/** Ce que la période de la source permet de dire le jour donné, seulement quand elle porte deux dates lisibles. */
export function periodState(duration: string, today: string): "ended" | "upcoming" | null {
  const [, d1, m1, y1, d2, m2, y2] = RANGE.exec(duration.trim()) ?? [];
  const [from, to] = [`${y1}-${m1}-${d1}`, `${y2}-${m2}-${d2}`];
  if (!isDay(from) || !isDay(to)) return null;
  return today > to ? "ended" : today < from ? "upcoming" : null;
}

const METERS_PER_DEGREE = 111_320;
type Segment = [Position, Position];

function toSegmentM(p: Position, [a, b]: Segment): number {
  const k = Math.cos((p.lat * Math.PI) / 180);
  const [ax, ay] = [(a.lon - p.lon) * k, a.lat - p.lat];
  const [dx, dy] = [(b.lon - a.lon) * k, b.lat - a.lat];
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy) * METERS_PER_DEGREE;
}

/** De quel côté de la droite (a, b) se trouve p. */
const side = (a: Position, b: Position, p: Position) => Math.sign((b.lon - a.lon) * (p.lat - a.lat) - (b.lat - a.lat) * (p.lon - a.lon));
const cross = ([a, b]: Segment, [c, d]: Segment) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const close = (s: Segment, t: Segment, meters: number) =>
  cross(s, t) || toSegmentM(s[0], t) <= meters || toSegmentM(s[1], t) <= meters || toSegmentM(t[0], s) <= meters || toSegmentM(t[1], s) <= meters;

/** Un point seul fait un segment de longueur nulle. */
const segmentsOf = (lines: Position[][]): Segment[] =>
  lines.flatMap((line) => (line.length === 1 ? [[line[0], line[0]] as Segment] : line.slice(1).map((b, i) => [line[i], b] as Segment)));

const OUTLINE: Position[] = SWISS_OUTLINE_STEPS.split(" ").reduce<Array<[number, number]>>((points, step) => {
  const [lon, lat] = step.split(",").map(Number);
  const [x, y] = points.at(-1) ?? [0, 0];
  return [...points, [x + lon, y + lat]];
}, []).map(([lon, lat]) => ({ lat: lat / 100, lon: lon / 100 }));
const BORDER = segmentsOf([[...OUTLINE, OUTLINE[0]]]);

/** Distance au contour sous laquelle le bloc est proposé : le proposer à tort est le moindre mal. */
const BORDER_M = 4000;
/** Plus large que toute marge demandée (`BORDER_M` au plus), en degrés de longitude comme de latitude : sert à écarter sans calculer. */
const BORDER_DEGREES = 0.06;

const apart = ([a, b]: Segment, [c, d]: Segment, margin: number) =>
  Math.min(a.lat, b.lat) - margin > Math.max(c.lat, d.lat) || Math.max(a.lat, b.lat) + margin < Math.min(c.lat, d.lat) ||
  Math.min(a.lon, b.lon) - margin > Math.max(c.lon, d.lon) || Math.max(a.lon, b.lon) + margin < Math.min(c.lon, d.lon);

/** Dans le contour réuni de la Suisse et du Liechtenstein, sans marge. */
export function inSwissOutline({ lat, lon }: Position): boolean {
  return BORDER.reduce((inside, [a, b]) => (a.lat > lat !== b.lat > lat && lon < a.lon + ((lat - a.lat) / (b.lat - a.lat)) * (b.lon - a.lon) ? !inside : inside), false);
}

/**
 * Le tracé entre-t-il en Suisse ou au Liechtenstein, ou passe-t-il à moins de `meters` (4 km pour les fermetures) ? Segments compris.
 * Contour propre à cet usage (`swiss-outline.ts`), écarté de 1,5 km au plus de sa source.
 */
export function entersSwitzerland(lines: Position[][], meters = BORDER_M): boolean {
  if (lines.some((line) => line.some(inSwissOutline))) return true;
  return segmentsOf(lines).some((segment) => BORDER.some((edge) => !apart(segment, edge, BORDER_DEGREES) && close(segment, edge, meters)));
}

function touches(trace: Segment[], lines: Position[][], meters: number): boolean {
  const marks = segmentsOf(lines);
  if (!marks.length) return false;
  const all = lines.flat();
  // La longitude se resserre avec la latitude : la marge est doublée.
  const margin = (meters / METERS_PER_DEGREE) * 2;
  const [south, north] = [Math.min(...all.map((p) => p.lat)) - margin, Math.max(...all.map((p) => p.lat)) + margin];
  const [west, east] = [Math.min(...all.map((p) => p.lon)) - margin, Math.max(...all.map((p) => p.lon)) + margin];
  // Chaque paire de points consécutifs est gardée entière : un segment peut traverser sans sommet dans le rectangle.
  return trace
    .filter(([a, b]) => Math.max(a.lat, b.lat) >= south && Math.min(a.lat, b.lat) <= north && Math.max(a.lon, b.lon) >= west && Math.min(a.lon, b.lon) <= east)
    .some((segment) => marks.some((mark) => close(segment, mark, meters)));
}

/** `detourOnly` : signalements proches par leur seule déviation, le tronçon fermé restant plus loin. */
export function closuresNear(closures: Closure[], trace: Position[][], meters = NEAR_TRACE_M): { near: Closure[]; farther: number; detourOnly: number[] } {
  const own = segmentsOf(trace);
  const near: Closure[] = [];
  const detourOnly: number[] = [];
  for (const closure of closures) {
    if (touches(own, closure.lines, meters)) near.push(closure);
    else if (touches(own, closure.detour, meters)) {
      near.push(closure);
      detourOnly.push(closure.id);
    }
  }
  return { near, farther: closures.length - near.length, detourOnly };
}
