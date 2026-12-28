/** L'événement d'un programme reçu : ni prénoms, ni contact, ni le lien du programme, qui les porte. */
import type { AgendaEvent } from "@/features/agenda/logique/ics";
import { describeDate } from "@/features/preparation-sorties/logique/sortie/details";
import { frDonner as t } from "@/shared/i18n/fr-donner";
import { timeText, type Programme } from "./programme";

export function programmeAgenda(programme: Programme, today: string, origin: string, weather: boolean): Omit<AgendaEvent, "reminders"> | null {
  const { madeAt, title, status, place, date, days, start, back } = programme;
  const day = describeDate(date, today);
  if (!day || day.past || status === "faite" || status === "annulee") return null;
  const url = weather ? `${origin}/fr/meteo` : "";
  return {
    uid: `programme-${madeAt}-${date}@alpisafe`,
    title,
    day: date,
    days,
    start,
    ...(back.day && back.time && { end: back }),
    location: place ? [place.name, place.where].filter(Boolean).join(", ") : "",
    description: [start && t.departure(timeText(start)), url && `${t.weather} ${url}`, url && `${t.bulletin} ${url}/avalanche`, t.written].filter(Boolean).join("\n"),
    url,
  };
}
