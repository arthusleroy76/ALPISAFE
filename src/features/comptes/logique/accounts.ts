/**
 * Comptes d'utilisateur (Supabase Auth) : validation du mot de passe et classement des erreurs,
 * sans jamais révéler si une adresse e-mail existe déjà (pas d'énumération de comptes).
 */
export const PASSWORD_MIN_LENGTH = 10;

export type PasswordCheck = { ok: true } | { ok: false; reason: "trop-court" };

export function checkPassword(password: string): PasswordCheck {
  return password.length >= PASSWORD_MIN_LENGTH ? { ok: true } : { ok: false, reason: "trop-court" };
}

/** Forme d'une `AuthError` de supabase-js : `code` est le code documenté, stable d'une langue à l'autre. */
export type AuthErrorLike = { message?: string; status?: number; code?: string } | null | undefined;

/** Codes documentés par supabase-js (`@supabase/auth-js/error-codes`) pour une adresse déjà inscrite. */
const EXISTING_ACCOUNT_CODES = ["user_already_exists", "email_exists"];

/** Un compte déjà inscrit reste muet, comme un succès : seule une vraie panne technique dit autre chose. */
export function signUpOutcome(error: AuthErrorLike): "ok" | "erreur" {
  if (!error) return "ok";
  return error.code && EXISTING_ACCOUNT_CODES.includes(error.code) ? "ok" : "erreur";
}

export type SignInOutcome = "ok" | "identifiants" | "panne";

/**
 * Mauvais mot de passe, adresse inconnue ou adresse pas confirmée : un seul message, « identifiants ».
 * Un service injoignable, trop sollicité (429) ou en panne (5xx) ne veut pas dire la même chose : « panne ».
 */
export function signInOutcome(error: AuthErrorLike): SignInOutcome {
  if (!error) return "ok";
  const status = error.status;
  if (status === undefined || status === 0 || status === 429 || (status >= 500 && status < 600)) return "panne";
  return "identifiants";
}

/**
 * Mot de passe oublié : Supabase ne renvoie jamais d'erreur pour une adresse inconnue (pas d'énumération).
 * Une erreur ici est donc une vraie panne technique (débit dépassé, adresse mal formée).
 */
export function resetPasswordOutcome(error: AuthErrorLike): "ok" | "erreur" {
  return error ? "erreur" : "ok";
}

/** Confirmation par l'adresse e-mail tapée : espaces et casse ignorés, une saisie vide ne correspond jamais. */
export function emailMatches(typed: string, email: string): boolean {
  const normalized = typed.trim().toLowerCase();
  return normalized !== "" && normalized === email.trim().toLowerCase();
}

/** Code posé par `public.supprimer_mon_compte()` (et par PostgREST pour une session expirée) quand personne n'est connecté. */
const DELETE_ACCOUNT_SESSION_CODES = ["42501", "PGRST301", "PGRST302"];

export type DeleteAccountOutcome = "ok" | "reconnecte" | "mot-de-passe" | "refuse" | "panne";

/**
 * Suppression de compte : une panne réseau ou un service trop sollicité (429) ou en panne (5xx) ne veut pas dire
 * la même chose qu'une session expirée (42501, 401) ni qu'une authentification par mot de passe trop vieille ou
 * absente (`mot_de_passe_requis`, posé par `20261217020000_suppression_mot_de_passe_recent.sql`) ; toute autre
 * erreur reste un refus, sans détail technique.
 */
export function deleteAccountOutcome(error: AuthErrorLike): DeleteAccountOutcome {
  if (!error) return "ok";
  if (error.message === "mot_de_passe_requis") return "mot-de-passe";
  const status = error.status;
  if (status === 401 || (error.code && DELETE_ACCOUNT_SESSION_CODES.includes(error.code))) return "reconnecte";
  if (status === undefined || status === 0 || status === 429 || (status >= 500 && status < 600)) return "panne";
  return "refuse";
}
