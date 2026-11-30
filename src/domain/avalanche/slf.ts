/**
 * Bulletin d'avalanche du SLF (Suisse et Liechtenstein) : lecture de la réponse GeoJSON et zone d'un point.
 * Rien n'est complété ni déduit. Licence et conditions : `docs/sources-et-licences.md`.
 */
import type { Point } from "@/domain/weather/forecast";

export type Level = 1 | 2 | 3 | 4 | 5;
export type Rating = { level: Level | null; word: string; subdivision: string; period: string };
export type Problem = { label: string; period: string; elevation: string | null; aspects: string[]; text: string };
type Ring = Array<[number, number]>;
export type Bulletin = {
  id: string; publishedAt: number | null; validFrom: number; validTo: number; nextUpdate: number | null;
  regions: string[]; ratings: Rating[]; problems: Problem[];
  /** Polygones de la zone : contour puis trous, en `[longitude, latitude]`. */
  rings: Ring[][];
};

export const OFFICIAL_BULLETIN = "https://www.slf.ch/fr/bulletin-davalanches-et-situation-nivologique/";

const LEVELS: Record<string, { level: Level | null; word: string }> = {
  low: { level: 1, word: "faible" }, moderate: { level: 2, word: "limité" }, considerable: { level: 3, word: "marqué" },
  high: { level: 4, word: "fort" }, very_high: { level: 5, word: "très fort" },
  no_snow: { level: null, word: "pas de neige" }, no_rating: { level: null, word: "aucun degré publié" },
};
const SUBDIVISIONS: Record<string, string> = { minus: "−", neutral: "=", plus: "+" };
const PROBLEMS: Record<string, string> = {
  new_snow: "Neige fraîche", wind_slab: "Neige soufflée", persistent_weak_layers: "Neige ancienne (couches fragiles persistantes)",
  wet_snow: "Neige mouillée", gliding_snow: "Glissement de neige", cornices: "Corniches", favourable_situation: "Situation favorable",
  no_distinct_avalanche_problem: "Pas de problème avalancheux marqué",
};
const ASPECTS: Record<string, string> = { N: "N", NE: "NE", E: "E", SE: "SE", S: "S", SW: "SO", W: "O", NW: "NO" };

type Json = Record<string, unknown>;
const object = (value: unknown): Json => (value && typeof value === "object" ? (value as Json) : {});
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(object) : []);
const text = (value: unknown) => (typeof value === "string" ? value : "");
const time = (value: unknown) => {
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

function polygons(geometry: unknown): Ring[][] {
  const { type, coordinates } = object(geometry);
  if (!Array.isArray(coordinates)) return [];
  const all = type === "Polygon" ? [coordinates] : type === "MultiPolygon" ? coordinates : [];
  return all.map((rings) => (rings as number[][][]).map((ring) => ring.map(([x, y]): [number, number] => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5])));
}

/** `null` : la réponse n'a pas la forme attendue. Un bulletin sans validité ou sans zone est écarté. */
export function parseBulletins(body: unknown): Bulletin[] | null {
  const { type, features } = object(body);
  if (type !== "FeatureCollection" || !Array.isArray(features)) return null;
  return list(features).flatMap((feature) => {
    const properties = object(feature.properties);
    const valid = object(properties.validTime);
    const [validFrom, validTo] = [time(valid.startTime), time(valid.endTime)];
    const rings = polygons(feature.geometry);
    if (validFrom === null || validTo === null || !rings.length) return [];
    return [{
      id: text(properties.bulletinID), publishedAt: time(properties.publicationTime), validFrom, validTo, nextUpdate: time(properties.nextUpdate),
      regions: list(properties.regions).map((region) => text(region.name)).filter(Boolean),
      ratings: list(properties.dangerRatings).map((rating) => {
        const known = LEVELS[text(rating.mainValue)] ?? { level: null, word: "degré non reconnu" };
        const subdivision = known.level === null ? "" : (SUBDIVISIONS[text(object(object(rating.customData).CH).subdivision)] ?? "");
        return { ...known, subdivision, period: text(rating.validTimePeriod) || "all_day" };
      }),
      problems: list(properties.avalancheProblems).map((problem) => ({
        label: PROBLEMS[text(problem.problemType)] ?? "Problème non reconnu",
        period: text(problem.validTimePeriod) || "all_day",
        elevation: describeElevation(problem.elevation),
        aspects: (Array.isArray(problem.aspects) ? problem.aspects : []).flatMap((aspect) => ASPECTS[text(aspect)] ?? []),
        text: plainText(problem.comment),
      })),
      rings,
    }];
  });
}

function inside(ring: Ring, { lng, lat }: Point) {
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
