import type { Checkpoint, RoadbookRow } from "./checkpoints";
import { DAYS_MAX } from "./details";
import { passageRange, passageTime } from "./schedule";

/** Une journée entre deux points : cumul de la feuille de route, jamais deviné quand une donnée manque. */
export type Stage = {
  day: number;
  from: string;
  to: string;
  distanceM: number;
  ascentM: number | null;
  descentM: number | null;
  /** La durée la plus longue, puis la plus courte. */
  minutes: number | null;
  minutesLow: number | null;
  /** Point de la trace où la journée finit. */
  endIndex: number;
};

const gap = (now: number | null, before: number | null) => (now === null || before === null ? null : now - before);

/** Les nuits sont des points de passage choisis ; les étapes suivent l'ordre du parcours, pas celui du choix. */
export function buildStages(rows: RoadbookRow[], nights: string[]): Stage[] {
  if (rows.length < 2) return [];
  const middle = rows.slice(1, -1).filter((row) => nights.includes(row.key));
  const bounds = [rows[0], ...middle, rows[rows.length - 1]];
  return bounds.slice(1).map((end, i) => {
    const start = bounds[i];
    return {
      day: i + 1,
      from: start.name,
      to: end.name,
      distanceM: end.distanceM - start.distanceM,
      ascentM: gap(end.ascentM, start.ascentM),
      descentM: gap(end.descentM, start.descentM),
      minutes: gap(end.minutes, start.minutes),
      minutesLow: gap(end.minutesLow, start.minutesLow),
      endIndex: end.index,
    };
  });
}

/** Au plus « jours moins un » nuits : au-delà, la liste ne change pas. */
export function toggleNight(nights: string[], id: string, days: number): string[] {
  if (nights.includes(id)) return nights.filter((night) => night !== id);
  return nights.length >= days - 1 ? nights : [...nights, id];
}

/** Relit des nuits venues du stockage : seuls les points de passage existants restent, une fois chacun. */
export function readNights(value: unknown, checkpoints: Checkpoint[]): string[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set(checkpoints.map((c) => c.id));
  return value.filter((id, i): id is string => typeof id === "string" && ids.has(id) && value.indexOf(id) === i);
}

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Heure de départ de chaque journée, « HH:MM » à la place du jour (la première est le jour 1), vide si non notée. */
export function readStarts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, DAYS_MAX).map((start) => (typeof start === "string" && CLOCK.test(start) ? start : ""));
}

/** Rend la même liste pour une heure qui n'existe pas ou un jour hors bornes : rien n'est corrigé en silence. */
export function setStart(starts: string[], dayIndex: number, value: string): string[] {
  if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex >= DAYS_MAX || (value !== "" && !CLOCK.test(value))) return starts;
  const next = Array.from({ length: Math.max(starts.length, dayIndex + 1) }, (_, i) => starts[i] ?? "");
  next[dayIndex] = value;
  return next;
}

/** Départ noté et arrivée qui en découle (à 5 minutes près) ; sans départ ou sans durée, rien n'est deviné. */
export function stageClock(stage: Stage, start: string): { start: string | null; arrival: string | null; nextDay: boolean } {
  const from = CLOCK.test(start) ? passageTime(start, 0) : null;
  const to = from && stage.minutes !== null ? passageRange(start, stage.minutesLow ?? stage.minutes, stage.minutes) : null;
  return { start: from?.clock ?? null, arrival: to?.text.replace(/^vers /, "") ?? null, nextDay: (to?.nextDays ?? 0) > 0 };
}
