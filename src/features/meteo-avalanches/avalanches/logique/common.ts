/**
 * Ce que les bulletins d'avalanche EAWS (SLF, Euregio…) ont en commun : le type `Bulletin`, la lecture des
 * textes et altitudes publiés, et la zone d'un point. Rien n'est complété ni déduit.
 */
import { COMPASS, COMPASS_LABELS, type Compass } from "@/shared/geo/orientations";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

export type Level = 1 | 2 | 3 | 4 | 5;
/** `elevation` : altitudes où vaut ce degré, quand le bulletin les donne. */
export type Rating = { level: Level | null; word: string; subdivision: string; period: string; elevation?: string | null };
/** Bornes d'altitude telles que publiées, en mètres ; `treeline` : l'une des bornes est la limite de la forêt, que le relief ne donne pas. */
export type ElevationRange = { lower: number | null; upper: number | null; treeline: boolean };
export type Problem = { /** Clé de `PROBLEMS` quand la source publie un type connu : elle choisit le pictogramme. */ type?: string; label: string; period: string; elevation: string | null; aspects: string[]; text: string; elevationRange?: ElevationRange | null };
/** Un texte publié en plus des degrés et des problèmes (activité avalancheuse, manteau neigeux, tendance…). */
export type Section = { heading: string; text: string };
export type Service = { name: string; url: string };
export type Ring = Array<[number, number]>;
export type Bulletin = {
  id: string; publishedAt: number | null; validFrom: number; validTo: number; nextUpdate: number | null;
  regions: string[]; ratings: Rating[]; problems: Problem[];
  /** Date de rédaction, quand la source la donne à part de la diffusion (facultatif : seul le BRA français la distingue). */
  writtenAt?: number | null;
  /** Points saillants publiés avant le détail (facultatif : le SLF n'en a pas dans cette source). */
  summary?: string;
  /** Textes publiés en plus, dans l'ordre de parution. */
  sections?: Section[];
  /** Service(s) auteur(s) de ce bulletin précis (facultatif : un seul service pour le SLF, donné par la source). */
  attribution?: Service[];
  /** Polygones de la zone : contour puis trous, en `[longitude, latitude]`. */
  rings: Ring[][];
};

export const LEVELS: Record<string, { level: Level | null; word: string }> = {
  low: { level: 1, word: "faible" }, moderate: { level: 2, word: "limité" }, considerable: { level: 3, word: "marqué" },
  high: { level: 4, word: "fort" }, very_high: { level: 5, word: "très fort" },
  no_snow: { level: null, word: "pas de neige" }, no_rating: { level: null, word: "aucun degré publié" },
};
export const PROBLEMS: Record<string, string> = {
  new_snow: "Neige fraîche", wind_slab: "Neige soufflée", persistent_weak_layers: "Neige ancienne (couches fragiles persistantes)",
  wet_snow: "Neige mouillée", gliding_snow: "Glissement de neige", cornices: "Corniches", favourable_situation: "Situation favorable",
  no_distinct_avalanche_problem: "Pas de problème avalancheux marqué",
};
export const ASPECTS: Record<string, string> = COMPASS_LABELS;

/** Les orientations affichées (« SO », « O », « NO ») relues comme des points de la rose, dans l'ordre de la rose. */
export const compassOf = (aspects: string[]): Compass[] => COMPASS.filter((direction) => aspects.includes(ASPECTS[direction]));

/** Côté de l'altitude citée, lu dans les mots de `describeElevation`. `null` : rien à dessiner. */
export const elevationSide = (words: string | null | undefined) =>
  words?.startsWith("au-dessus de ") ? "above" : words?.startsWith("en dessous de ") ? "below" : words?.startsWith("entre ") ? "between" : null;

export type Json = Record<string, unknown>;
export const object = (value: unknown): Json => (value && typeof value === "object" ? (value as Json) : {});
export const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(object) : []);
export const text = (value: unknown) => (typeof value === "string" ? value : "");
export const time = (value: unknown) => {
  const read = Date.parse(text(value));
  return Number.isFinite(read) ? read : null;
};

const ENTITIES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: "\"", apos: "’", "#39": "’", deg: "°" };

/** Le texte publié contient du balisage : seuls ses mots sont gardés. */
export function plainText(value: unknown): string {
  return text(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/&(nbsp|amp|lt|gt|quot|apos|#39|deg);/g, (_, name: string) => ENTITIES[name])
    .replace(/\s+/g, " ")
    .trim();
}

/** Bornes telles que publiées : des mètres, ou la limite de la forêt. */
export function describeElevation(value: unknown): string | null {
  const { lowerBound, upperBound } = object(value);
  const bound = (raw: unknown) => (raw === "treeline" ? "la limite de la forêt" : /^\d+$/.test(text(raw)) ? `${text(raw)} m` : null);
  const [low, high] = [bound(lowerBound), bound(upperBound)];
  if (low && high) return `entre ${low.replace(/ m$/, "")} et ${high}`;
  if (low) return `au-dessus de ${low}`;
  return high ? `en dessous de ${high}` : null;
}

export function elevationRange(value: unknown): ElevationRange | null {
  const { lowerBound, upperBound } = object(value);
  const meters = (raw: unknown) => (/^\d+$/.test(text(raw)) ? Number(text(raw)) : null);
  const range = { lower: meters(lowerBound), upper: meters(upperBound), treeline: lowerBound === "treeline" || upperBound === "treeline" };
  return range.lower === null && range.upper === null && !range.treeline ? null : range;
}

/** `null` : la limite de la forêt est une des bornes et le relief ne la donne pas ; rien n'est deviné. */
export function inElevationRange(elevation: number, { lower, upper, treeline }: ElevationRange): boolean | null {
  if ((lower !== null && elevation < lower) || (upper !== null && elevation > upper)) return false;
  return treeline ? null : true;
}

export function polygons(geometry: unknown): Ring[][] {
  const { type, coordinates } = object(geometry);
  if (!Array.isArray(coordinates)) return [];
  const all = type === "Polygon" ? [coordinates] : type === "MultiPolygon" ? coordinates : [];
  return all.map((rings) => (rings as number[][][]).map((ring) => ring.map(([x, y]): [number, number] => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5])));
}

export function inside(ring: Ring, { lng, lat }: Point) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [ring[i], ring[j]];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
}

export function bulletinAt(bulletins: Bulletin[], point: Point): Bulletin | null {
  return bulletins.find((b) => b.rings.some(([outline, ...holes]) => inside(outline, point) && !holes.some((hole) => inside(hole, point)))) ?? null;
}

export const bulletinState = ({ validFrom, validTo }: Pick<Bulletin, "validFrom" | "validTo">, now: number) =>
  now < validFrom ? "a-venir" : now < validTo ? "valable" : "expire";
