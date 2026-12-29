import { readChecks, type Checks } from "./party-check";

/** Quand et avec qui : ce que la personne saisit sur sa sortie. L'activité est portée par la cotation. */
export type Details = { area: string; date: string; days: string; participants: string[]; checks: Checks };
export const EMPTY_DETAILS: Details = { area: "", date: "", days: "", participants: [], checks: {} };

export const DAYS_MAX = 30;
export const AREA_MAX = 80;
export const PARTICIPANTS_MAX = 20;
export const PARTICIPANT_NAME_MAX = 40;

/** Rien de saisi vaut un jour ; une saisie hors des bornes vaut `null`, sans correction. */
export function parseDays(raw: string): number | null {
  const value = raw.trim();
  if (value === "") return 1;
  const days = /^\d+$/.test(value) ? Number(value) : Number.NaN;
  return days >= 1 && days <= DAYS_MAX ? days : null;
}

/** Rend la même liste quand il n'y a rien à ajouter. */
export function addParticipant(list: string[], raw: string): string[] {
  const name = raw.trim().replace(/\s+/g, " ").slice(0, PARTICIPANT_NAME_MAX).trim();
  const known = list.some((other) => other.toLocaleLowerCase("fr") === name.toLocaleLowerCase("fr"));
  return !name || known || list.length >= PARTICIPANTS_MAX ? list : [...list, name];
}

/** Le nombre de jours tel qu'il se compare : « » et « 1 » se valent, une saisie illisible reste à part. */
export const daysKey = (raw: string) => String(parseDays(raw) ?? "?");

const long = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Date « AAAA-MM-JJ » en toutes lettres, ou `null` si elle n'existe pas. `today` a la même forme. */
export function describeDate(date: string, today: string): { label: string; past: boolean } | null {
  const at = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
  if (!at || Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== date) return null;
  return { label: long.format(at), past: date < today };
}

export function readDetails(value: unknown): Details {
  const { area, date, days, participants, checks } = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const names = Array.isArray(participants)
    ? participants.reduce<string[]>((list, name) => (typeof name === "string" ? addParticipant(list, name) : list), [])
    : [];
  return {
    area: typeof area === "string" ? area.slice(0, AREA_MAX) : "",
    date: typeof date === "string" ? date.slice(0, 10) : "",
    days: typeof days === "string" ? days.slice(0, 4) : "",
    participants: names,
    checks: readChecks(checks, names),
  };
}
