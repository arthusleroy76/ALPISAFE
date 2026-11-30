/** Cotation recopiée par la personne depuis sa source. AlpiSafe n'en déduit ni couleur ni niveau. */
export const ACTIVITIES = [
  { id: "randonnee", label: "Randonnée" },
  { id: "alpinisme", label: "Alpinisme" },
  { id: "ski", label: "Ski de randonnée" },
  { id: "escalade", label: "Escalade" },
  { id: "via-ferrata", label: "Via ferrata" },
] as const;

export type ActivityId = (typeof ACTIVITIES)[number]["id"];
export type Rating = { activity: ActivityId | ""; grade: string; source: string };
export const EMPTY_RATING: Rating = { activity: "", grade: "", source: "" };
export const GRADE_MAX = 20;
export const SOURCE_MAX = 120;

export function describeRating({ activity, grade, source }: Rating): { title: string; note: string } {
  const value = grade.trim();
  if (!value) return { title: "Non coté", note: "Cela ne veut pas dire facile : l’information manque." };
  const label = ACTIVITIES.find((a) => a.id === activity)?.label;
  return {
    title: label ? `${value} · ${label}` : value,
    note: source.trim() ? `Saisie par toi, d’après : ${source.trim()}.` : "Source non renseignée : note d’où vient cette cotation.",
  };
}
