/**
 * Une sortie donnée à quelqu'un : le format des copies, avec ce que « Repartir de cette sortie » garde.
 * La trace est réécrite depuis ce qu'AlpiSafe en lit : ni auteur, ni adresse, ni heures de passage.
 */
import { isClock, type AgendaEvent } from "@/features/agenda/logique/ics";
import { writeCopy } from "@/features/carnet/logique/copie";
import { startAgain } from "@/features/carnet/logique/repartir";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { describeDate, parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { buildGpx, fileSlug } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { parseGpx } from "@/shared/gpx/parse";
import { frDonner as t } from "@/shared/i18n/fr-donner";

function cleanTrack(text: string): string {
  const gpx = parseGpx(text);
  const segments = gpx.segments.map((segment) => ({ ...segment, points: segment.points.map((point) => ({ ...point, time: null })) }));
  return buildGpx({ name: gpx.name, gpx: { ...gpx, segments }, checkpoints: [] });
}

export function writeGiven(outing: SavedOuting, id: string, now: Date): { name: string; text: string } {
  const fresh = startAgain(outing, id, now);
  const slug = fileSlug(fresh.title);
  const { main, variant } = fresh;
  const given: SavedOuting = {
    ...fresh,
    main: main && { fileName: `${slug}.gpx`, text: cleanTrack(main.text), demo: main.demo },
    variant: variant && { ...variant, fileName: `${slug}-variante.gpx`, text: cleanTrack(variant.text) },
  };
  const { text } = writeCopy([given], now, undefined, true);
  return { name: `alpisafe-preparation-${slug}.json`, text };
}

/** `null` : sans date, date passée, sortie faite ou annulée. */
export function agendaOf(outing: SavedOuting, today: string, origin: string): Omit<AgendaEvent, "reminders"> | null {
  const { id, title, status, details, timing, dayStarts, prep } = outing;
  const date = describeDate(details.date, today);
  if (!date || date.past || status === "faite" || status === "annulee") return null;
  const days = parseDays(details.days) ?? 1;
  const noted = (days > 1 && dayStarts[0]) || timing.start;
  const start = isClock(noted) ? noted : "";
  const url = `${origin}${prepHref("meteo", id)}`;
  return {
    uid: `${id}@alpisafe`,
    title,
    day: details.date,
    days,
    start,
    location: [prep?.place?.name ?? details.area.trim(), prep?.place?.where].filter(Boolean).join(", "),
    description: [start && t.departure(start.replace(":", " h ")), `${t.here} ${url}`, t.written].filter(Boolean).join("\n"),
    url,
  };
}
