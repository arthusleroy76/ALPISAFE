/** Ce que l'espace gardien range avant de l'afficher. Les règles des déclarations restent dans `declarations.ts`. */
import { declaredToday, type Declaration, type DeclaredField, type DeclaredStatus, type Draft, type Role } from "./declarations";

const PARIS = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
export const parisDay = (now: Date) => PARIS.format(now);

export type GuardedHut = { structure: string; roles: Role[]; directPublication: boolean };

/** Une habilitation lie un compte, un rôle et un refuge : deux rôles sur un même refuge n'en font qu'un à l'écran. */
export function guardedHuts(habilitations: Array<{ structure: string; role: Role; directPublication: boolean }>): GuardedHut[] {
  const huts = new Map<string, GuardedHut>();
  for (const { structure, role, directPublication } of habilitations) {
    const hut = huts.get(structure) ?? { structure, roles: [], directPublication: false };
    huts.set(structure, { structure, roles: [...new Set([...hut.roles, role])], directPublication: hut.directPublication || directPublication });
  }
  return [...huts.values()];
}

/** `moved` mène d'un identifiant de fiche réunie à la fiche qui reste. */
export function hutName(structure: string, points: Array<{ id: string; name: string | null }>, moved: Record<string, string>): string | null {
  const id = moved[structure] ?? structure;
  return points.find((point) => point.id === id)?.name ?? null;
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
