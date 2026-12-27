/** Range les sorties du carnet d'après leur état et leurs dates. Une date passée ne rend jamais une sortie faite. */
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { isDay } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

const DAY_MS = 86_400_000;
/** Les dates « AAAA-MM-JJ » se comptent en UTC : le changement d'heure ne décale rien. */
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** Premier et dernier jour, vides sans date lisible. Une période va d'une borne à l'autre. */
export function datesOf({ details, prep }: SavedOuting): { first: string; last: string } {
  if (isDay(details.date)) {
    const days = parseDays(details.days) ?? 1;
    return { first: details.date, last: new Date(Date.parse(details.date) + (days - 1) * DAY_MS).toISOString().slice(0, 10) };
  }
  return { first: prep?.period?.from ?? "", last: prep?.period?.to ?? "" };
}

/** Le jour où la course a été faite, à défaut sa date. */
export const doneDay = (outing: SavedOuting) => outing.done?.on ?? datesOf(outing).first;

export type Carnet = Record<"past" | "upcoming" | "someday" | "done" | "cancelled", SavedOuting[]> & { next: SavedOuting | null };

export function arrange(outings: SavedOuting[], today: string): Carnet {
  const carnet: Carnet = { next: null, past: [], upcoming: [], someday: [], done: [], cancelled: [] };
  for (const outing of outings) {
    const { last } = datesOf(outing);
    if (outing.status === "faite") carnet.done.push(outing);
    else if (outing.status === "annulee") carnet.cancelled.push(outing);
    else if (outing.status === "reportee" || !last) carnet.someday.push(outing);
    else (last < today ? carnet.past : carnet.upcoming).push(outing);
  }
  const first = (outing: SavedOuting) => datesOf(outing).first;
  carnet.upcoming.sort((a, b) => first(a).localeCompare(first(b)));
  carnet.past.sort((a, b) => first(b).localeCompare(first(a)));
  carnet.done.sort((a, b) => doneDay(b).localeCompare(doneDay(a)));
  carnet.next = carnet.upcoming.shift() ?? null;
  return carnet;
}

export type Countdown = { kind: "aujourdhui" | "demain" | "encours" } | { kind: "dans"; days: number };

/** Pour une sortie à venir ou en cours. */
export function countdown(outing: SavedOuting, today: string): Countdown {
  const days = daysBetween(today, datesOf(outing).first);
  if (days < 0) return { kind: "encours" };
  return days === 0 ? { kind: "aujourdhui" } : days === 1 ? { kind: "demain" } : { kind: "dans", days };
}
