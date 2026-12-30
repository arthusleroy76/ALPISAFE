/**
 * Retours de visite. Un avis dit ce qui a été vu un jour donné : rien ici ne le reporte dans l'état actuel d'un refuge.
 */
import { isDay, object } from "@/shared/validation/read";
import { STRUCTURE_ID } from "./favoris";

export const REVIEWS_KEY = "alpisafe:refuges-avis";
export const REVIEWS_MAX = 300;
/** Les mêmes bornes que la migration des avis partagés. */
export const ACCESS_MAX = 200;
export const COMMENT_MAX = 500;
export const RATINGS = [1, 2, 3, 4, 5] as const;
export const SEEN_STATES = ["ouvert", "ferme", "partiel"] as const;
export const FIRST_DAY = "1900-01-01";

export type SeenState = (typeof SEEN_STATES)[number];
export type ReviewDraft = { rating: number | null; visitedOn: string; state: SeenState | null; access: string; comment: string };
export type Review = ReviewDraft & { id: string; hut: string; rating: number };
export type DraftError = "rating" | "date" | "future";

export const EMPTY_DRAFT: ReviewDraft = { rating: null, visitedOn: "", state: null, access: "", comment: "" };

const isRating = (value: unknown): value is number => (RATINGS as readonly unknown[]).includes(value);

export function draftErrors({ rating, visitedOn }: ReviewDraft, today: string): DraftError[] {
  const errors: DraftError[] = isRating(rating) ? [] : ["rating"];
  if (!isDay(visitedOn) || visitedOn < FIRST_DAY) errors.push("date");
  else if (visitedOn > today) errors.push("future");
  return errors;
}

const cut = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
const seen = (value: unknown) => SEEN_STATES.find((state) => state === value) ?? null;

function readReview(value: unknown): Review[] {
  const { id, hut, rating, visitedOn, state, access, comment } = object(value);
  if (typeof id !== "string" || !id || typeof hut !== "string" || !STRUCTURE_ID.test(hut) || !isRating(rating) || !isDay(visitedOn)) return [];
  return [{ id: id.slice(0, 40), hut, rating, visitedOn: visitedOn as string, state: seen(state), access: cut(access, ACCESS_MAX), comment: cut(comment, COMMENT_MAX) }];
}

export function parseReviews(raw: string | null): Review[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(data) ? data.flatMap(readReview).slice(0, REVIEWS_MAX) : [];
  } catch {
    return [];
  }
}

export const reviewsFull = (list: Review[]) => list.length >= REVIEWS_MAX;

/** Plafond atteint, un ajout rend la liste telle quelle : aucun ancien avis n'est poussé dehors. */
export function saveReview(list: Review[], review: Review): Review[] {
  if (list.some((kept) => kept.id === review.id)) return list.map((kept) => (kept.id === review.id ? review : kept));
  return reviewsFull(list) ? list : [review, ...list];
}

/** La valeur gardée contient-elle ce que la relecture écarte, et que la prochaine écriture effacerait ? */
export function losesEntries(raw: string | null, parse: (raw: string) => unknown[]): boolean {
  if (raw === null) return false;
  try {
    const data: unknown = JSON.parse(raw);
    return !Array.isArray(data) || parse(raw).length < data.length;
  } catch {
    return true;
  }
}

export const removeReview = (list: Review[], id: string) => list.filter((review) => review.id !== id);

/** Les avis d'une fiche, anciens identifiants compris, la visite la plus récente d'abord. */
export const ofHut = (list: Review[], ids: string[]) =>
  list.filter((review) => ids.includes(review.hut)).sort((a, b) => b.visitedOn.localeCompare(a.visitedOn));

export const average = (list: Review[]) => (list.length ? list.reduce((sum, { rating }) => sum + rating, 0) / list.length : null);

/** « il y a 4 mois », en mois et années entiers écoulés. */
export function visitAge(visitedOn: string, today: string, tag: string): string {
  const [from, to] = [new Date(`${visitedOn}T00:00:00Z`), new Date(`${today}T00:00:00Z`)];
  const days = Math.round((to.getTime() - from.getTime()) / 86_400_000);
  const months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth() - (to.getUTCDate() < from.getUTCDate() ? 1 : 0);
  const words = new Intl.RelativeTimeFormat(tag, { numeric: "auto" });
  if (months < 1) return words.format(-days, "day");
  // « always » : « l'année dernière » laisserait croire à une année civile.
  const counted = new Intl.RelativeTimeFormat(tag, { numeric: "always" });
  return months < 24 ? counted.format(-months, "month") : counted.format(-Math.floor(months / 12), "year");
}

export type SharedReview = {
  id: string; rating: number; visitedOn: string; state: SeenState | null; access: string; comment: string; mine: boolean;
  /** La clé de l'avis sur l'appareil qui l'a publié ; connue de son auteur seulement. */
  key: string | null;
};
export type Shared = { total: number; average: number | null; reviews: SharedReview[] };

/** `null` : réponse illisible, à ne pas confondre avec aucun avis. */
export function readShared(data: unknown): Shared | null {
  const { total, moyenne, avis } = object(data);
  if (typeof total !== "number" || !Array.isArray(avis)) return null;
  const reviews = avis.flatMap((row) => {
    const { id, note, visite, etat_constate, acces, retour, de_moi, cle } = object(row);
    if (typeof id !== "string" || !isRating(note) || !isDay(visite)) return [];
    return [{ id, rating: note, visitedOn: visite as string, state: seen(etat_constate), access: cut(acces, ACCESS_MAX), comment: cut(retour, COMMENT_MAX), mine: de_moi === true, key: de_moi === true && typeof cle === "string" ? cle : null }];
  });
  return { total, average: typeof moyenne === "number" ? moyenne : null, reviews };
}
