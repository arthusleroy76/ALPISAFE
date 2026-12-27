/** Ce que l'espace gardien range avant de l'afficher. Les règles des déclarations restent dans `declarations.ts`. */
import { declaredToday, isRestrictive, type Declaration, type DeclaredField, type DeclaredStatus, type Draft, type OwnDeclaration, type Role } from "./declarations";

const PARIS = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
export const parisDay = (now: Date) => PARIS.format(now);

export type GuardedHut = {
  /** L'identifiant courant de la fiche. */
  structure: string;
  /** Sous lequel part une nouvelle déclaration : le courant s'il est habilité, sinon l'ancien. */
  target: string;
  /** Les identifiants habilités, dont les déclarations sont lues. */
  sources: string[];
  /** Ceux d'entre eux à publication directe. */
  directs: string[];
  roles: Role[];
  /** La publication directe de `target`. */
  directPublication: boolean;
};

/**
 * Un refuge par fiche : deux rôles sur un même refuge, ou deux fiches réunies (`moved` mène de l'ancien identifiant
 * au courant), n'en font qu'un à l'écran.
 */
export function guardedHuts(habilitations: Array<{ structure: string; role: Role; directPublication: boolean }>, moved: Record<string, string> = {}): GuardedHut[] {
  const groups = new Map<string, typeof habilitations>();
  for (const habilitation of habilitations) {
    const current = moved[habilitation.structure] ?? habilitation.structure;
    groups.set(current, [...(groups.get(current) ?? []), habilitation]);
  }
  return [...groups].map(([structure, group]) => {
    const sources = [...new Set(group.map((h) => h.structure))].sort((a, b) => Number(b === structure) - Number(a === structure));
    const directs = sources.filter((id) => group.some((h) => h.structure === id && h.directPublication));
    return { structure, target: sources[0], sources, directs, roles: [...new Set(group.map((h) => h.role))], directPublication: directs.includes(sources[0]) };
  });
}

/** La déclaration d'une touche : à partir d'aujourd'hui, sans fin ; une présence ne vaut que pour le jour. */
export const directDraft = (field: DeclaredField, value: string, today: string): Draft =>
  ({ field, value, start: today, end: field === "presence" ? today : null });

export type Current<T extends Declaration> = { declaration: T; status: DeclaredStatus };

export function currentByField<T extends Declaration>(declarations: T[], today: string): Map<DeclaredField, Current<T>[]> {
  const fields = new Map<DeclaredField, Current<T>[]>();
  for (const { field, status, declarations: group } of declaredToday(declarations, today)) {
    fields.set(field, [...(fields.get(field) ?? []), ...group.map((declaration) => ({ declaration, status }))]);
  }
  return fields;
}

/** Ce qu'un bloc replié dit sans l'ouvrir : les champs qui ont une valeur, dont ceux à actualiser. */
export function foldCount(fields: Map<DeclaredField, Current<Declaration>[]>, names: readonly DeclaredField[]) {
  const filled = names.flatMap((name) => (fields.has(name) ? [fields.get(name)!] : []));
  return { declared: filled.length, stale: filled.filter((current) => current.some(({ status }) => status === "a-actualiser")).length };
}

/** Retirer une fermeture ou une restriction publiée, datée ou non, fait disparaître un avertissement : on le redemande. */
export const needsConfirmation = (item: OwnDeclaration) =>
  item.state === "publiee" && isRestrictive(item.field, item.value);

/** La présence se redit dans la journée : une présence du jour remplace l'absence du jour sans question. */
export const replacesPresence = (draft: Draft, closures: Declaration[], today: string) =>
  draft.field === "presence" && draft.start === today && draft.end === today
  && closures.length > 0 && closures.every((closure) => closure.start === today && closure.end === today);

/**
 * Ce que la base remplacera par la saisie et qui avertissait (`refuge_remplacer`) : une fermeture datée prend la place
 * de toute valeur restrictive du même refuge, du même champ et de même début, avec ou sans fin. Les textes s'empilent.
 */
export const replacedBy = <T extends Declaration>(draft: Draft, declarations: T[], target: string): T[] =>
  draft.end !== null && draft.field !== "restrictions" && draft.field !== "information" && isRestrictive(draft.field, draft.value)
    ? declarations.filter((d) =>
      (!("state" in d) || d.state === "publiee") && d.structure === target && d.field === draft.field && d.start === draft.start
      && isRestrictive(d.field, d.value) && !(d.value === draft.value && d.end === draft.end))
    : [];
