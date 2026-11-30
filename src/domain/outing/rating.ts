/** Cotation recopiée par la personne depuis sa source. AlpiSafe n'en déduit ni couleur ni niveau. */
import { findScale, scalesFor, type Scale, type ScaleId } from "./scales";

export const ACTIVITIES = [
  { id: "randonnee", label: "Randonnée" },
  { id: "alpinisme", label: "Alpinisme" },
  { id: "ski", label: "Ski de randonnée" },
  { id: "escalade", label: "Escalade" },
  { id: "via-ferrata", label: "Via ferrata" },
] as const;

export type ActivityId = (typeof ACTIVITIES)[number]["id"];
export type Rating = { activity: ActivityId | ""; scale: ScaleId | ""; grade: string; source: string };
export const EMPTY_RATING: Rating = { activity: "", scale: "", grade: "", source: "" };
export const GRADE_MAX = 20;
export const SOURCE_MAX = 120;

/** L'identifiant du référentiel s'il vaut pour l'activité, sinon rien. */
export const scaleOf = (activity: ActivityId | "", id: unknown): ScaleId | "" => scalesFor(activity).find((scale) => scale.id === id)?.id ?? "";

export const withActivity = (rating: Rating, activity: ActivityId | ""): Rating => ({ ...rating, activity, scale: scaleOf(activity, rating.scale) });

export type RatingView = {
  title: string;
  note: string;
  scale?: Scale;
  /** Explication du degré, quand il s'écrit comme ceux du référentiel. */
  meaning?: string;
  warning?: string;
};

export function describeRating({ activity, scale: id, grade, source }: Rating): RatingView {
  const scale = findScale(scaleOf(activity, id));
  const value = grade.trim();
  const shown = scale ? { scale } : {};
  if (!value) return { title: "Non coté", note: "Cela ne veut pas dire facile : l’information manque.", ...shown };
  const label = ACTIVITIES.find((a) => a.id === activity)?.label;
  const degree = scale?.read(value);
  return {
    title: [degree?.code ?? value, label].filter(Boolean).join(" · "),
    note: source.trim() ? `Saisie par toi, d’après : ${source.trim()}.` : "Source non renseignée : note d’où vient cette cotation.",
    ...shown,
    ...(degree && { meaning: degree.meaning }),
    ...(scale && !degree && { warning: `À vérifier : « ${value} » ne s’écrit pas comme les degrés de ce référentiel (${scale.writing})` }),
  };
}
