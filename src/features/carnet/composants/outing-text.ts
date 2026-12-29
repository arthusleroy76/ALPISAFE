/** Les lignes d'une sortie : seulement ce qui a été saisi. */
import { datesOf, doneDay } from "@/features/carnet/logique/classement";
import { describeDate, parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { ACTIVITIES } from "@/features/preparation-sorties/logique/sortie/rating";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { fr } from "@/shared/i18n/fr";
import { frCarnet } from "@/shared/i18n/fr-carnet";

export const dayLabel = (day: string) => describeDate(day, "")?.label.replace(/ 1 (?=\D)/, " 1er ") ?? "";
const capital = (text: string) => text.replace(/^./, (first) => first.toLocaleUpperCase("fr-FR"));

export function whenLine(outing: SavedOuting): string {
  if (outing.status === "faite") return capital(dayLabel(doneDay(outing)));
  const { first, last } = datesOf(outing);
  if (!first) return "";
  if (!outing.details.date) return frCarnet.period(dayLabel(first), dayLabel(last));
  const days = parseDays(outing.details.days) ?? 1;
  return [capital(dayLabel(first)), days > 1 ? frCarnet.days(days) : ""].filter(Boolean).join(" · ");
}

/** Le lieu et l'activité ; le lieu ne se répète pas quand il donne déjà son nom à la sortie. */
export function whereLine({ title, prep, details, rating, status }: SavedOuting): string {
  const place = prep?.place?.name || details.area.trim();
  return [status === "reportee" ? fr.saved.status.reportee : "", place === title ? "" : place, ACTIVITIES.find((a) => a.id === rating.activity)?.label]
    .filter(Boolean)
    .join(" · ");
}
