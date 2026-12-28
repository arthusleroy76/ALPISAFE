export type DayDepth = { at: number; depth: number };

export const HISTORY_DAYS = 7;
const DAY_SECONDS = 86_400;
/** En dessous, l'échelle de la courbe ne se resserre plus : quelques centimètres ne remplissent pas sa hauteur. */
const MIN_SPAN_CM = 20;

const dayKey = (timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });

/** La dernière mesure de chaque jour du fuseau, sur `HISTORY_DAYS` jours ; un jour sans mesure reste absent. */
export function dailyDepths(samples: DayDepth[], timeZone: string): DayDepth[] {
  const dayOf = dayKey(timeZone);
  const days = new Map<string, DayDepth>();
  for (const sample of [...samples].sort((a, b) => a.at - b.at)) days.set(dayOf.format(sample.at * 1000), sample);
  const newest = [...days.keys()].at(-1);
  if (newest === undefined) return [];
  const oldest = Date.parse(newest) / 1000 - (HISTORY_DAYS - 1) * DAY_SECONDS;
  return [...days].filter(([day]) => Date.parse(day) / 1000 >= oldest).map(([, sample]) => sample);
}

/** La courbe en morceaux de jours qui se suivent : un jour sans mesure n'est pas enjambé. */
export function depthRuns(days: DayDepth[], timeZone: string): DayDepth[][] {
  const dayOf = dayKey(timeZone);
  const date = (day: DayDepth) => Date.parse(dayOf.format(day.at * 1000)) / 1000;
  const runs: DayDepth[][] = [];
  days.forEach((day, index) => {
    if (index === 0 || date(day) - date(days[index - 1]) > DAY_SECONDS) runs.push([]);
    runs[runs.length - 1].push(day);
  });
  return runs;
}

export function depthScale(depths: number[]): { low: number; high: number } {
  const [low, high] = [Math.min(...depths), Math.max(...depths)];
  if (high - low >= MIN_SPAN_CM) return { low, high };
  const bottom = Math.max(0, (low + high - MIN_SPAN_CM) / 2);
  return { low: bottom, high: bottom + MIN_SPAN_CM };
}
