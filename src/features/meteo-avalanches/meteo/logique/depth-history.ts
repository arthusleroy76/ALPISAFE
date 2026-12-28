export type DayDepth = { at: number; depth: number };

export const HISTORY_DAYS = 7;
const DAY_SECONDS = 86_400;

/** La dernière mesure de chaque jour du fuseau, sur `HISTORY_DAYS` jours ; un jour sans mesure reste absent. */
export function dailyDepths(samples: DayDepth[], timeZone: string): DayDepth[] {
  const dayOf = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const days = new Map<string, DayDepth>();
  for (const sample of [...samples].sort((a, b) => a.at - b.at)) days.set(dayOf.format(sample.at * 1000), sample);
  const newest = [...days.keys()].at(-1);
  if (newest === undefined) return [];
  const oldest = Date.parse(newest) / 1000 - (HISTORY_DAYS - 1) * DAY_SECONDS;
  return [...days].filter(([day]) => Date.parse(day) / 1000 >= oldest).map(([, sample]) => sample);
}
