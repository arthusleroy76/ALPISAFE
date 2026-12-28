/**
 * Commentaires de refuges.info (CC BY-SA 2.0), datés par `/api/commentaires`. La date est celle de l'écriture :
 * un commentaire ne prouve pas une visite ce jour-là.
 */
import { isDay } from "@/shared/validation/read";
import { LIST_LIMIT, object, number, prose, text, type Bbox } from "./refuges";

/** `day` à `null` : date absente ou illisible, le commentaire reste. */
export type HutComment = { id: number; pointId: number; day: string | null; text: string; author: string | null };

/** Rayon autour de la trace, à vol d'oiseau. Choix d'affichage d'AlpiSafe : aucune source ne le fixe. */
export const RECENT_RADIUS_M = 5_000;
/** Une seule demande de commentaires par trace, pour ces points au plus, les plus proches d'abord. */
export const RECENT_POINTS_MAX = 60;
export const RECENT_SHOWN_MAX = 5;
/** Au-delà, la synthèse dit depuis quand rien n'est écrit. Choix d'AlpiSafe, aucune durée officielle. */
export const RECENT_QUIET_DAYS = 7;
/** Plafond affiché sur une fiche ; le service n'en propose pas. */
export const HUT_COMMENTS_MAX = 10;

export function commentsUrl(base: string, pointIds: number[]): string {
  return `${base}/api/commentaires?${new URLSearchParams({ id_point: pointIds.join(","), format_texte: "texte" })}`;
}

/** Tous les types de points : un commentaire sur une source ou un passage compte aussi. */
export function recentPointsUrl(base: string, bbox: Bbox): string {
  return `${base}/api/bbox?${new URLSearchParams({ bbox: bbox.join(","), type_points: "all", nb_points: String(LIST_LIMIT), detail: "simple" })}`;
}

/**
 * Le plus récent d'abord. Les envois de photo sans texte sont écartés.
 * `null` : réponse illisible, à ne pas confondre avec « aucun commentaire », qui porte tout de même la licence.
 */
export function parseComments(json: unknown): HutComment[] | null {
  const { copyright, ...entries } = object(json);
  if (!text(copyright)) return null;
  return Object.values(entries)
    .map((raw) => {
      const c = object(raw);
      return { id: number(c.id_commentaire), pointId: number(c.id_point), written: text(c.date_commentaire), text: prose(c.texte_commentaire), author: text(c.auteur_commentaire) || null };
    })
    .filter((c): c is typeof c & { id: number; pointId: number } => c.id !== null && c.pointId !== null && c.text !== "")
    .map(({ written, ...comment }) => ({ written, comment: { ...comment, day: isDay(written.slice(0, 10)) ? written.slice(0, 10) : null } }))
    // Les dates illisibles en dernier : rien ne dit qu'elles sont récentes.
    .sort((a, b) => Number(!!b.comment.day) - Number(!!a.comment.day) || b.written.localeCompare(a.written))
    .map(({ comment }) => comment);
}

/** Jours entiers entre deux dates « AAAA-MM-JJ ». Jamais négatif : l'appareil peut retarder sur le service. */
export function commentAge(day: string, today: string): number {
  return Math.max(0, Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000));
}
