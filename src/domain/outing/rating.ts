/** Cotation recopiée par la personne depuis sa source. AlpiSafe n'en déduit ni couleur ni niveau. */
import { findScale, scalesFor, type Gauge, type Scale, type ScaleId } from "./scales";

export const ACTIVITIES = [
  { id: "randonnee", label: "Randonnée" },
  { id: "alpinisme", label: "Alpinisme" },
  { id: "ski", label: "Ski de randonnée" },
  { id: "escalade", label: "Escalade" },
  { id: "via-ferrata", label: "Via ferrata" },
] as const;

export type ActivityId = (typeof ACTIVITIES)[number]["id"];
/** `year` : année de la source, pour dire quand l'information date. */
export type Rating = { activity: ActivityId | ""; scale: ScaleId | ""; grade: string; source: string; year: string };
export const EMPTY_RATING: Rating = { activity: "", scale: "", grade: "", source: "", year: "" };
/** La cotation propre à une trace : l'activité, elle, vaut pour toute la sortie. */
export type TrackRating = Omit<Rating, "activity">;
export const EMPTY_TRACK_RATING: TrackRating = { scale: "", grade: "", source: "", year: "" };
export const GRADE_MAX = 20;
export const SOURCE_MAX = 120;
export const YEAR_MAX = 4;
/** Seuil provisoire : à partir de cet âge, la source est signalée ancienne. */
export const OLD_AFTER_YEARS = 5;

/** Âge de la source en années, ou `null` quand l'année n'est pas exploitable. */
export function sourceAge(year: string, thisYear: number): number | null {
  const value = /^(19|20)\d\d$/.test(year.trim()) ? Number(year.trim()) : Number.NaN;
  return value <= thisYear ? thisYear - value : null;
}

/** L'identifiant du référentiel s'il vaut pour l'activité, sinon rien. */
export const scaleOf = (activity: ActivityId | "", id: unknown): ScaleId | "" => scalesFor(activity).find((scale) => scale.id === id)?.id ?? "";

export const withActivity = (rating: Rating, activity: ActivityId | ""): Rating => ({ ...rating, activity, scale: scaleOf(activity, rating.scale) });

export type RatingView = {
  title: string;
  note: string;
  scale?: Scale;
  /** Explication du degré, quand il s'écrit comme ceux du référentiel. */
  meaning?: string;
  /** Place du degré dans son échelle, pour les crans : absente tant que rien n'est reconnu. */
  gauges?: Gauge[];
  warning?: string;
  /** La source date : dit seulement quand l'année en cours est connue. */
  old?: string;
};

export function describeRating({ activity, scale: id, grade, source, year }: Rating, thisYear?: number): RatingView {
  const scale = findScale(scaleOf(activity, id));
  const value = grade.trim();
  const shown = scale ? { scale } : {};
  if (!value) return { title: "Non coté", note: "Cela ne veut pas dire facile : l’information manque.", ...shown };
  const label = ACTIVITIES.find((a) => a.id === activity)?.label;
  const degree = scale?.read(value);
  const age = thisYear === undefined ? null : sourceAge(year, thisYear);
  const dated = sourceAge(year, thisYear ?? 2099) === null ? "" : ` (${year.trim()})`;
  return {
    title: [degree?.code ?? value, label].filter(Boolean).join(" · "),
    note: source.trim() ? `Saisie par toi, d’après : ${source.trim()}${dated}.` : "Source non renseignée : note d’où vient cette cotation.",
    ...shown,
    ...(degree && { meaning: degree.meaning, gauges: degree.gauges }),
    ...(scale && !degree && { warning: `À vérifier : « ${value} » ne s’écrit pas comme les degrés de ce référentiel (${scale.writing})` }),
    ...(age !== null && age >= OLD_AFTER_YEARS && { old: `Information ancienne : source de ${year.trim()} (${age} ans). Vérifie ce qui a changé depuis.` }),
  };
}

/** Quand les plans s'échangent, chaque cotation suit sa trace. */
export function swapRatings({ activity, ...main }: Rating, variant: TrackRating | undefined): { main: Rating; variant: TrackRating } {
  const next = variant ?? EMPTY_TRACK_RATING;
  return { main: { ...next, activity, scale: scaleOf(activity, next.scale) }, variant: main };
}
