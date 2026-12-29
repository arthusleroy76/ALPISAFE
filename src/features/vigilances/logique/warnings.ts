/** Ce que l'écran fait des avis déjà lus, sans rien de la lecture du flux. */
import type { Warning } from "@/features/vigilances/logique/vigilance";

const AVALANCHES = 9;
export const isAvalanche = (warning: Warning) => warning.type === AVALANCHES;

const PARIS_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
export const parisDay = (time: number) => PARIS_DAY.format(time);

/** Cache de deux minutes compris, les conditions de MeteoAlarm laissent dix minutes entre la publication et l'affichage. */
export const SHOWN_FOR = 7 * 60_000;

const addDays = (day: string, count: number) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10);

/** `days` à `null` : durée illisible, la fin de la sortie n'est pas connue. */
export type OutingDays = { date: string; days: number | null };
/** `read` : les jours de la sortie que le flux porte ; `beyond` : le premier qu'il ne porte pas. */
export type Looked = { today: string; read: string[]; beyond: string | null };

/** La vigilance de Météo-France porte sur le jour même et le lendemain. Une sortie passée vaut « pas de date ». */
export function lookedDays(outing: OutingDays | null, readAt: number): Looked {
  const today = parisDay(readAt);
  const published = [today, addDays(today, 1)];
  const last = !outing?.date ? "" : outing.days === null ? null : addDays(outing.date, outing.days - 1);
  if (!outing?.date || (last !== null && last < today)) return { today, read: published, beyond: null };
  const first = outing.date > today ? outing.date : today;
  const read = published.filter((day) => day >= first && (last === null || day <= last));
  const after = addDays(published[1], 1);
  const beyond = first > published[1] ? first : last === null || last > published[1] ? after : null;
  return { today, read, beyond };
}

/** Les avis pas encore finis qui touchent l'un de ces jours, les plus forts d'abord. */
export const warningsOn = (warnings: Warning[], now: number, days: string[]) =>
  warnings
    .filter((warning) => warning.expires > now && days.some((day) => parisDay(warning.onset) <= day && day <= parisDay(warning.expires - 1)))
    .sort((a, b) => b.level - a.level || a.onset - b.onset);

/** Orange ou rouge sur l'un des jours regardés : le bloc monte en tête de la synthèse. */
export const hasStrong = (warnings: Warning[], now: number, days: string[]) => warningsOn(warnings, now, days).some(({ level }) => level >= 3);
