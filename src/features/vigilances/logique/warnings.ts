/** Ce que l'écran fait des avis déjà lus, sans rien de la lecture du flux. */
import type { Warning } from "@/features/vigilances/logique/vigilance";

const AVALANCHES = 9;
export const isAvalanche = (warning: Warning) => warning.type === AVALANCHES;

const PARIS_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
export const parisDay = (time: number) => PARIS_DAY.format(time);

/** La vigilance de Météo-France porte sur le jour même et le lendemain. */
export const reaches = (day: string, readAt: number) => day <= parisDay(readAt + 86_400_000);

/** Les avis qui touchent ce jour ; sans jour, tous ceux qui ne sont pas finis. */
export const warningsFor = (warnings: Warning[], now: number, day: string) =>
  warnings
    .filter((warning) => warning.expires > now && (!day || (parisDay(warning.onset) <= day && day <= parisDay(warning.expires - 1))))
    .sort((a, b) => b.level - a.level || a.onset - b.onset);

/** Orange ou rouge sur le jour regardé : le bloc monte en tête de la synthèse. */
export const hasStrong = (warnings: Warning[], now: number, day: string) => warningsFor(warnings, now, day).some(({ level }) => level >= 3);
