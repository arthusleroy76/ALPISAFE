/** Les saisons du rappel. À part : les dangers les lisent sans charger les textes du rappel. */
export const REMINDER_SEASONS = [
  { id: "hiver", label: "Hiver" },
  { id: "printemps", label: "Printemps" },
  { id: "ete-automne", label: "Été et automne" },
] as const;
export type ReminderSeason = (typeof REMINDER_SEASONS)[number]["id"];

/** La saison d'une date « AAAA-MM-JJ » : hiver de décembre à février, printemps de mars à mai. `null` si la date n'est pas lisible. */
export function seasonOfDate(date: string): ReminderSeason | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const month = match ? Number(match[2]) : 0;
  if (month < 1 || month > 12) return null;
  return month <= 2 || month === 12 ? "hiver" : month <= 5 ? "printemps" : "ete-automne";
}
