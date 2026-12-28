/**
 * Ce qu'un gardien ou un gestionnaire habilité déclare de son refuge, gardé dans la base
 * (`supabase/migrations/20261227000000_refuges_gardiens.sql`). Les champs, valeurs, durées et règles de texte
 * recopient la base ; un essai compare les deux. Les jours sont ceux de Paris, au format AAAA-MM-JJ.
 */
import { isDay, object } from "@/shared/validation/read";
import { SERVICE_FIELDS, STATE_VALUES, type ServiceField, type StateField } from "./catalogue/claims";

export type TextField = "restrictions" | "information";
export type CapacityField = "capacite" | "capaciteHiver";
export type DeclaredField = StateField | ServiceField | "eau" | CapacityField | TextField;

/** Jours pendant lesquels une déclaration vaut encore après celui de sa dernière confirmation. */
export const DECLARED_DAYS: Record<DeclaredField, number> = {
  presence: 1, acces: 7, information: 7, ouverture: 14, eau: 14, restrictions: 14,
  gardiennage: 30, espaceHiver: 30, douche: 30, toilettes: 30, chauffage: 30, electricite: 30, repas: 30,
  reservation: 90, matelas: 365, fauteuil: 365, capacite: 365, capaciteHiver: 365,
};

export const DECLARED_FIELDS = Object.keys(DECLARED_DAYS) as DeclaredField[];

export const ROLES = ["gestionnaire", "gardien", "contributeur"] as const;
export type Role = (typeof ROLES)[number];

export const DECLARATION_STATES = ["en_attente", "publiee", "remplacee", "refusee", "retiree"] as const;
export type DeclarationState = (typeof DECLARATION_STATES)[number];

const isTextField = (field: DeclaredField): field is TextField => field === "restrictions" || field === "information";
const isCapacityField = (field: DeclaredField): field is CapacityField => field === "capacite" || field === "capaciteHiver";

const YES_NO = ["oui", "non"] as const;

/** Les valeurs d'un champ à choix ; `null` pour un nombre de places ou un texte libre. « inconnu » ne se déclare pas. */
export function choicesFor(field: DeclaredField): readonly string[] | null {
  if (field in STATE_VALUES) return STATE_VALUES[field as StateField].filter((value) => value !== "inconnu");
  return field === "eau" || (SERVICE_FIELDS as readonly string[]).includes(field) ? YES_NO : null;
}

/** Dates JJ/MM/AAAA, mises à part avant de chercher un numéro. */
const DATE = /(?<![0-9])(?:0?[1-9]|[12][0-9]|3[01])([/.-])(?:0?[1-9]|1[0-2])\1(?:19|20)[0-9]{2}(?![0-9])/g;
/** 9 chiffres ou plus, séparés seulement par des blancs, des tirets ou . / ( ) _ · • * |. Ni virgule ni deux-points : listes et heures passent. */
const PHONE = /[0-9](?:[. /()_·•*|\t\n\r\u00a0\u2000-\u200b\u2010-\u2015\u202f\u2212-]*[0-9]){8}/;
/** Domaine nu : un point collé devant une extension courante, en fin de mot. Celles qui sont aussi des mots n'y sont pas. */
const DOMAIN = /[a-z0-9àâäéèêëîïôöùûüçœæ-]\.(?:fr|com|org|net|ch|it|es|de|at|eu|info|io|be|uk|lu|nl|app|biz|mobi|ovh|bzh|cat|cloud|online|shop|swiss|tirol)(?![a-z0-9àâäéèêëîïôöùûüçœæ])/i;
/** Lien court ou de messagerie (« bit.ly/… », « wa.me/… ») : l'extension est un mot, seule la barre le trahit. */
const SHORT_LINK = /[a-z0-9-]\.(?:me|ly|gl|gg|co|to|ee|am|in|gd|gy|link|page)\//i;

/** Texte libre déjà rogné : 3 à 500 caractères, sans adresse e-mail, lien, domaine ni numéro de téléphone. */
export function isAcceptableText(text: string): boolean {
  const length = [...text].length;
  return length >= 3 && length <= 500 && !text.includes("@") && !text.toLowerCase().includes("http") && !text.includes("://") && !text.toLowerCase().includes("www.")
    && !DOMAIN.test(text) && !SHORT_LINK.test(text) && !PHONE.test(text.replace(DATE, "x"));
}

export function allowedValue(field: DeclaredField, value: string): boolean {
  if (isTextField(field)) return isAcceptableText(value);
  if (isCapacityField(field)) return /^(0|[1-9][0-9]{0,2})$/.test(value);
  return choicesFor(field)?.includes(value) ?? false;
}

const RESTRICTIVE_VALUES = ["ferme", "non-garde", "absent", "indisponible", "restreint", "perturbe"];

export function isRestrictive(field: DeclaredField, value: string): boolean {
  if (field === "restrictions") return true;
  if (field === "eau") return value === "non";
  return field !== "information" && RESTRICTIVE_VALUES.includes(value);
}

export type Declaration = {
  structure: string;
  field: DeclaredField;
  value: string;
  role: Role;
  start: string;
  end: string | null;
  declaredOn: string;
  confirmedOn: string;
  validDays: number;
};
export type OwnDeclaration = Declaration & { id: string; state: DeclarationState; mine: boolean };
export type AdminDeclaration = Declaration & { id: string; state: DeclarationState; email: string | null };

const STRUCTURE_ID = /^r[0-9a-f]{12}$/;
const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T => (list as readonly unknown[]).includes(value);

function readDeclaration(row: unknown): Declaration | null {
  const { structure, champ, valeur, role, debut, fin, declare_le, confirme_le, validite_jours } = object(row);
  if (typeof structure !== "string" || !STRUCTURE_ID.test(structure) || !oneOf(DECLARED_FIELDS, champ)) return null;
  if (typeof valeur !== "string" || !allowedValue(champ, valeur) || !oneOf(ROLES, role)) return null;
  if (!isDay(debut) || (fin !== null && !isDay(fin)) || !isDay(declare_le) || !isDay(confirme_le)) return null;
  if (typeof validite_jours !== "number" || !Number.isInteger(validite_jours) || validite_jours < 1) return null;
  return { structure, field: champ, value: valeur, role, start: debut, end: fin, declaredOn: declare_le, confirmedOn: confirme_le, validDays: validite_jours };
}

function readRows<T>(data: unknown, read: (row: unknown) => T | null): T[] {
  return Array.isArray(data) ? data.map(read).filter((item): item is T => item !== null) : [];
}

/** Lecture prudente de la réponse de la base : une ligne mal formée est écartée, les autres restent. */
export const readDeclarations = (data: unknown): Declaration[] => readRows(data, readDeclaration);

function readIdentified(row: unknown) {
  const declaration = readDeclaration(row);
  const { id, etat } = object(row);
  if (!declaration || typeof id !== "string" || !oneOf(DECLARATION_STATES, etat)) return null;
  return { ...declaration, id, state: etat };
}

export const readOwnDeclarations = (data: unknown): OwnDeclaration[] =>
  readRows(data, (row) => {
    const declaration = readIdentified(row);
    return declaration && { ...declaration, mine: object(row).de_moi === true };
  });

export const readAdminDeclarations = (data: unknown): AdminDeclaration[] =>
  readRows(data, (row) => {
    const declaration = readIdentified(row);
    const { adresse } = object(row);
    return declaration && { ...declaration, email: typeof adresse === "string" ? adresse : null };
  });

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;
const published = (declaration: Declaration) => !("state" in declaration) || declaration.state === "publiee";

export type DeclaredStatus = "actuel" | "annonce" | "a-actualiser";
export type DeclaredToday<T extends Declaration = Declaration> = { field: DeclaredField; status: DeclaredStatus; declarations: T[] };

const isClosure = (declaration: Declaration) => declaration.end !== null && isRestrictive(declaration.field, declaration.value);

/** Dernier jour où la déclaration vaut sans nouvelle confirmation. */
export function reconfirmAfter(declaration: Declaration): string {
  const days = Math.min(declaration.validDays, DECLARED_DAYS[declaration.field]);
  return new Date(Date.parse(declaration.confirmedOn) + days * DAY_MS).toISOString().slice(0, 10);
}

function statusOn(declaration: Declaration, today: string): DeclaredStatus {
  if (today <= reconfirmAfter(declaration)) return "actuel";
  return isClosure(declaration) ? "annonce" : "a-actualiser";
}

/**
 * Ce qui vaut aujourd'hui, champ par champ. Une fermeture datée l'emporte sur une valeur déclarée après elle ; une
 * valeur restrictive sans fin, sur une valeur contraire commencée avant elle ; sinon la dernière déclarée. La base
 * rend les lignes de la dernière déclarée à la première : à jour égal, cet ordre départage. Derrière une valeur
 * restrictive, les autres valeurs restrictives en cours du champ suivent, sauf une restriction sans fin déjà levée :
 * une fermeture jusqu'au 30 ne disparaît pas derrière une fermeture du 10 au 12 déclarée après. Les textes libres
 * s'affichent tous, groupés par état. Un champ peut donc paraître plusieurs fois.
 */
export function declaredToday<T extends Declaration>(declarations: T[], today: string): DeclaredToday<T>[] {
  const current = declarations.filter((d) => published(d) && d.start <= today && (d.end === null || d.end >= today));
  return DECLARED_FIELDS.flatMap((field): DeclaredToday<T>[] => {
    const pool = current.filter((d) => d.field === field);
    if (pool.length === 0) return [];
    if (isTextField(field)) {
      return (["actuel", "annonce", "a-actualiser"] as const).flatMap((status) => {
        const group = pool.filter((d) => statusOn(d, today) === status);
        return group.length ? [{ field, status, declarations: group }] : [];
      });
    }
    const byDeclared = pool.toSorted((a, b) => b.declaredOn.localeCompare(a.declaredOn));
    // Une restriction sans fin est levée par une valeur contraire en cours, commencée et déclarée après elle.
    const ordered = byDeclared.filter((d, rank) => !(d.end === null && isRestrictive(field, d.value)
      && byDeclared.slice(0, rank).some((later) => !isRestrictive(field, later.value) && later.start > d.start)));
    const closures = ordered.filter(isClosure);
    const open = ordered.filter((d) => d.end === null && isRestrictive(field, d.value));
    const standing = ordered.filter((d) => isRestrictive(field, d.value) || !open.some((restriction) => restriction.start > d.start));
    const winner = (closures.length ? closures : standing)[0];
    const others = isRestrictive(field, winner.value) ? ordered.filter((d) => d !== winner && isRestrictive(field, d.value)) : [];
    return [winner, ...others].map((d) => ({ field, status: statusOn(d, today), declarations: [d] }));
  });
}

/** Les périodes annoncées qui n'ont pas commencé, la plus proche d'abord. */
export const upcoming = <T extends Declaration>(declarations: T[], today: string): T[] =>
  declarations.filter((d) => published(d) && d.start > today).toSorted((a, b) => a.start.localeCompare(b.start));

export type Draft = { field: DeclaredField; value: string; start: string; end: string | null; validDays?: number | null };

/** Fermetures datées du même champ qui chevauchent la période saisie : le formulaire propose de les retirer. */
export function conflicts<T extends Declaration>(declarations: T[], draft: Draft): T[] {
  if (isTextField(draft.field)) return [];
  return declarations.filter((d) =>
    published(d) && d.field === draft.field && isClosure(d)
    && !(d.value === draft.value && d.start === draft.start && d.end === draft.end)
    && d.end! >= draft.start && (draft.end === null || d.start <= draft.end));
}

export type DraftError = "champ" | "valeur" | "periode" | "validite";

/** Mêmes bornes que la base, pour répondre avant l'envoi. Un texte libre est rogné avant d'être jugé. */
export function checkDraft(draft: Draft, today: string): DraftError | null {
  const { field, value, start, end, validDays } = draft;
  if (!oneOf(DECLARED_FIELDS, field)) return "champ";
  if (!allowedValue(field, isTextField(field) ? value.trim() : value)) return "valeur";
  if (!isDay(start) || daysBetween(today, start) < -1 || daysBetween(today, start) > 550) return "periode";
  if (end !== null && (!isDay(end) || end < start || end < today || daysBetween(today, end) > 550)) return "periode";
  if (validDays != null && (!Number.isInteger(validDays) || validDays < 1 || validDays > DECLARED_DAYS[field])) return "validite";
  return null;
}

/** Forme d'une erreur de `@supabase/postgrest-js`, ou d'un échec réseau. */
export type DeclarationErrorLike = { message?: string; code?: string } | null | undefined;

const RAISED = {
  non_connecte: "non-connecte",
  refuge_non_habilite: "non-habilite",
  refuge_reserve: "reserve",
  refuge_frequence: "frequence",
  refuge_trop: "trop",
  champ_invalide: "champ",
  valeur_invalide: "valeur",
  periode_invalide: "periode",
  validite_invalide: "validite",
  role_invalide: "refuse",
  structure_invalide: "refuse",
  filtre_invalide: "refuse",
  declaration_close: "close",
  declaration_introuvable: "introuvable",
  habilitation_introuvable: "introuvable",
  compte_introuvable: "compte-introuvable",
  perimee: "perimee",
  plus_recente: "plus-recente",
  demande_en_cours: "demande-en-cours",
  deja_habilite: "deja-habilite",
  trop_de_demandes: "trop-demandes",
  demande_introuvable: "demande-introuvable",
} as const;

export type DeclarationOutcome = "ok" | "panne" | "concurrence" | (typeof RAISED)[keyof typeof RAISED];

export function declarationOutcome(error: DeclarationErrorLike): DeclarationOutcome {
  if (!error) return "ok";
  if (error.message && Object.hasOwn(RAISED, error.message)) return RAISED[error.message as keyof typeof RAISED];
  // Index unique : une autre écriture est passée entre le contrôle et la nôtre.
  if (error.code === "23505") return "concurrence";
  // Droit d'exécution refusé (rôle anon) ou jeton qui n'est plus valable.
  if (error.code === "42501" || error.code === "PGRST301" || error.code === "PGRST302") return "non-connecte";
  return "panne";
}
