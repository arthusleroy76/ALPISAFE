import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

/**
 * Sorties gardées dans le compte (table `public.sorties`, RLS) : traduction des erreurs Postgrest ou
 * réseau en résultats compréhensibles, sans jamais confondre une vraie panne avec une limite atteinte.
 */

/** Limite de la colonne `data` d'une sortie (migration `20261217000000_sorties.sql`). */
export const ACCOUNT_OUTING_MAX_BYTES = 2_097_152;

/** Forme d'une erreur de `@supabase/postgrest-js`, ou d'un échec réseau renvoyé par `fetch`. */
export type SortieErrorLike = { message?: string; code?: string; status?: number } | null | undefined;

/** Code et message posés par le déclencheur SQL quand le compte a déjà 50 sorties. */
const LIMIT_CODE = "P0001";
const LIMIT_MESSAGE = "sorties_limite";
/** Contrôle Postgres (`check`) dépassé. */
const CHECK_VIOLATION_CODE = "23514";
/** Nom posé par Postgres pour la contrainte sur `data` quand elle n'est pas nommée explicitement. */
const DATA_CHECK_NAME = "_data_check";
/** Date illisible par Postgres (`saved_at`). */
const INVALID_DATETIME_CODE = "22007";
/** La sécurité ligne par ligne refuse l'accès : pas de rôle autorisé (anonyme, ou session reconnue mais refusée). */
const PERMISSION_DENIED_CODE = "42501";
/** Session absente ou expirée côté PostgREST : le jeton n'est plus valable du tout. */
const SESSION_EXPIRED_CODES = ["PGRST301", "PGRST302"];

export type SortieOutcome = "ok" | "refuse" | "acces-refuse" | "non-connecte" | "panne";
export type SaveSortieOutcome = SortieOutcome | "limite" | "taille";

export function saveSortieOutcome(error: SortieErrorLike): SaveSortieOutcome {
  if (!error) return "ok";
  if (error.code === PERMISSION_DENIED_CODE) return "acces-refuse";
  if (error.code && SESSION_EXPIRED_CODES.includes(error.code)) return "non-connecte";
  if (error.code === LIMIT_CODE && error.message?.includes(LIMIT_MESSAGE)) return "limite";
  if (error.code === CHECK_VIOLATION_CODE) return error.message?.includes(DATA_CHECK_NAME) ? "taille" : "refuse";
  if (error.code === INVALID_DATETIME_CODE) return "refuse";
  // Un service injoignable, trop sollicité (429) ou en panne (5xx) ne porte aucun des codes ci-dessus.
  return "panne";
}

export function sortieOutcome(error: SortieErrorLike): SortieOutcome {
  if (!error) return "ok";
  if (error.code === PERMISSION_DENIED_CODE) return "acces-refuse";
  if (error.code && SESSION_EXPIRED_CODES.includes(error.code)) return "non-connecte";
  if (error.code === CHECK_VIOLATION_CODE || error.code === INVALID_DATETIME_CODE) return "refuse";
  return "panne";
}

/** Relit une ligne de `public.sorties` : `null` si sa colonne `data` est illisible ou absente. */
export function readAccountOuting(row: { data?: unknown } | null | undefined): SavedOuting | null {
  return row ? readSavedOuting(row.data) : null;
}
