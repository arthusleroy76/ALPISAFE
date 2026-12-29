import { ASPECTS, type Aspect } from "@/features/carte/relief/aspect";
import { number, record } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import type { TerrainNote } from "./prep";

/** Les retours de terrain sur la ligne du temps : le plus récent en haut, les dates d'observation inconnues en bas. */
export const terrainTimeline = (notes: TerrainNote[]): TerrainNote[] =>
  notes.filter((note) => note.kind === "terrain").sort((a, b) => b.observedOn.localeCompare(a.observedOn));

/* Le terrain de la trace : ce qui est gardé avec la sortie, relu défensivement. Le calcul est dans `sortie/track-terrain.ts`. */

/** Seuil d'une « portion raide », en degrés : une plaque demande 30° ou plus (SLF, « Caution Avalanches! », 2022). */
export const STEEP_SLOPE = 30;
/** Au-delà, les portions les moins raides ne sont pas gardées ; leur nombre reste dit. */
export const STEEP_KEPT = 100;
/** Longueur des autres listes gardées ; le total reste compté et la coupe est dite. */
export const LIST_KEPT = 200;

export type TrackSpan = { fromM: number; toM: number };
export type SteepPortion = TrackSpan & { lowM: number; highM: number; maxSlope: number; aspects: Aspect[] };
const GLACIER_SOURCES = ["ign", "suisse", "haut-adige"] as const;
export type GlacierSourceId = (typeof GLACIER_SOURCES)[number];
/** `name` vide : non publié. `year` : année du relevé, ou pour l'IGN de la dernière modification de la fiche. */
export type CrossedGlacier = TrackSpan & { name: string; source: GlacierSourceId; year: number | null };
const BORDER_COUNTRIES = ["Italie", "Autriche", "Espagne", "Andorre"] as const;
export type BorderCountry = (typeof BORDER_COUNTRIES)[number];
export type BulletinPart = {
  /** La part de la trace hors de toute zone de bulletin branché. Absente d'une lecture plus ancienne. */
  area?: { uncoveredM: number; totalM: number; startOutside: boolean };
  /** Le jour pour lequel le croisement a été fait. */
  day: string;
  status: "ok" | "no-aspect" | "no-bulletin" | "unreadable";
  used: { source: string; regions: string[]; publishedAt: number | null; validFrom: number; validTo: number }[];
  portions: (TrackSpan & { problems: string[] })[];
  portionsTotal: number;
  /** Portions de la trace qu'aucun bulletin valable n'a permis de comparer. */
  uncompared: TrackSpan[];
  uncomparedM: number;
  uncomparedTotal: number;
  /** Bulletins reçus pour une zone de la trace, mais qui ne couvrent pas ce jour : non croisés. */
  outside: { source: string; validFrom: number; validTo: number }[];
  silent: string[];
  altitudeMissing: boolean;
  /** Une borne citée est la limite de la forêt, que le relief ne donne pas. */
  treeline: boolean;
};
export type TrackTerrain = {
  /** Empreinte du fichier lu : une autre trace périme la lecture. */
  track: string;
  readAt: number;
  slopes:
    | { status: "ok"; stepM: number; resolutionM: number; unreadM: number; total: number; steepM: number; portions: SteepPortion[] }
    | { status: "failed" | "too-wide" };
  glaciers: {
    asked: GlacierSourceId[]; failed: GlacierSourceId[]; truncated: boolean;
    /** Pays à moins de 2 km dont les contours ne sont pas lus, là où une source l'est par ailleurs. */
    border: BorderCountry[];
    /** Portions pour lesquelles aucune source n'est lue. */
    uncovered: TrackSpan[]; uncoveredM: number; uncoveredTotal: number;
    crossed: CrossedGlacier[]; crossedTotal: number;
  };
  /** `null` : aucun jour choisi, rien n'a été demandé. */
  bulletin: BulletinPart | null;
};

export function trackKey(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${text.length.toString(36)}-${(hash >>> 0).toString(36)}`;
}

/** La trace a pu changer pendant la lecture : le résultat n'est alors pas gardé. */
export function withRelief(outing: SavedOuting, relief: TrackTerrain): SavedOuting {
  if (!outing.prep || !outing.main || trackKey(outing.main.text) !== relief.track) return outing;
  // Deux lectures en même temps : celle commencée la première ne remplace pas la suivante.
  const kept = readRelief(outing.prep.relief);
  if (kept && kept.track === relief.track && kept.readAt > relief.readAt) return outing;
  return { ...outing, prep: { ...outing.prep, relief } };
}

const short = (value: unknown, max = 120) => (typeof value === "string" ? value.slice(0, max) : "");
const rows = <T>(value: unknown, read: (item: Record<string, unknown>) => T | null, max = LIST_KEPT): T[] =>
  (Array.isArray(value) ? value : []).slice(0, max).flatMap((item) => {
    const data = record(item);
    const kept = data && read(data);
    return kept ? [kept] : [];
  });
const texts = (value: unknown) => (Array.isArray(value) ? value.slice(0, 20).map((item) => short(item)).filter(Boolean) : []);
/** Le total d'une liste coupée : celui noté, ou à défaut la longueur reçue. */
const totalOf = (noted: unknown, list: unknown) => Math.max(number(noted) ?? 0, Array.isArray(list) ? list.length : 0);
const spanLength = (spans: TrackSpan[]) => spans.reduce((sum, { fromM, toM }) => sum + toM - fromM, 0);
const sourceIds = (value: unknown) => GLACIER_SOURCES.filter((id) => Array.isArray(value) && value.includes(id));

function span(data: Record<string, unknown>): TrackSpan | null {
  const fromM = number(data.fromM);
  const toM = number(data.toM);
  return fromM !== null && toM !== null && fromM >= 0 && toM >= fromM ? { fromM, toM } : null;
}

function validity(data: Record<string, unknown>) {
  const [validFrom, validTo] = [number(data.validFrom), number(data.validTo)];
  return validFrom !== null && validTo !== null ? { validFrom, validTo } : null;
}

function readSlopes(value: unknown): TrackTerrain["slopes"] {
  const data = record(value);
  const [stepM, resolutionM, unreadM] = [number(data?.stepM), number(data?.resolutionM), number(data?.unreadM)];
  if (data?.status !== "ok" || stepM === null || resolutionM === null || unreadM === null) return { status: data?.status === "too-wide" ? "too-wide" : "failed" };
  const portions = rows(data.portions, (item): SteepPortion | null => {
    const where = span(item);
    const [lowM, highM, maxSlope] = [number(item.lowM), number(item.highM), number(item.maxSlope)];
    const aspects = ASPECTS.filter((aspect) => Array.isArray(item.aspects) && item.aspects.includes(aspect));
    return where && lowM !== null && highM !== null && maxSlope !== null ? { ...where, lowM, highM, maxSlope, aspects } : null;
  }, STEEP_KEPT);
  return { status: "ok", stepM, resolutionM, unreadM, total: Math.max(portions.length, number(data.total) ?? 0), steepM: number(data.steepM) ?? 0, portions };
}

function readBulletinPart(value: unknown): BulletinPart | null {
  const data = record(value);
  const status = (["ok", "no-aspect", "no-bulletin", "unreadable"] as const).find((item) => item === data?.status);
  if (!data || !status || !/^\d{4}-\d{2}-\d{2}$/.test(short(data.day))) return null;
  const area = record(data.area);
  const [uncoveredM, totalM] = [number(area?.uncoveredM), number(area?.totalM)];
  return {
    ...(area && uncoveredM !== null && totalM !== null && { area: { uncoveredM, totalM, startOutside: area.startOutside === true } }),
    day: short(data.day),
    status,
    used: rows(data.used, (item) => {
      const valid = validity(item);
      return valid && short(item.source) ? { source: short(item.source), regions: texts(item.regions), publishedAt: number(item.publishedAt), ...valid } : null;
    }),
    portions: rows(data.portions, (item) => {
      const where = span(item);
      return where ? { ...where, problems: texts(item.problems) } : null;
    }),
    portionsTotal: totalOf(data.portionsTotal, data.portions),
    uncompared: rows(data.uncompared, span),
    uncomparedM: number(data.uncomparedM) ?? spanLength(rows(data.uncompared, span)),
    uncomparedTotal: totalOf(data.uncomparedTotal, data.uncompared),
    outside: rows(data.outside, (item) => {
      const valid = validity(item);
      return valid ? { source: short(item.source), ...valid } : null;
    }),
    silent: texts(data.silent),
    altitudeMissing: data.altitudeMissing === true,
    treeline: data.treeline === true,
  };
}

/** `undefined` : pas de lecture, ou lecture illisible. */
export function readRelief(value: unknown): TrackTerrain | undefined {
  const data = record(value);
  const readAt = number(data?.readAt);
  const glaciers = record(data?.glaciers);
  if (!data || !glaciers || !short(data.track, 40) || readAt === null || readAt <= 0) return undefined;
  return {
    track: short(data.track, 40),
    readAt,
    slopes: readSlopes(data.slopes),
    glaciers: {
      asked: sourceIds(glaciers.asked),
      failed: sourceIds(glaciers.failed),
      truncated: glaciers.truncated === true,
      border: BORDER_COUNTRIES.filter((country) => Array.isArray(glaciers.border) && glaciers.border.includes(country)),
      uncovered: rows(glaciers.uncovered, span),
      uncoveredM: number(glaciers.uncoveredM) ?? spanLength(rows(glaciers.uncovered, span)),
      uncoveredTotal: totalOf(glaciers.uncoveredTotal, glaciers.uncovered),
      crossedTotal: totalOf(glaciers.crossedTotal, glaciers.crossed),
      crossed: rows(glaciers.crossed, (item) => {
        const where = span(item);
        const source = GLACIER_SOURCES.find((id) => id === item.source);
        return where && source ? { ...where, name: short(item.name), source, year: number(item.year) } : null;
      }),
    },
    bulletin: readBulletinPart(data.bulletin),
  };
}
