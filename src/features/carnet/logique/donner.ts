/**
 * Une sortie donnée à quelqu'un : le format des copies, avec ce qui vaudra encore un autre jour.
 * La trace est réécrite depuis ce qu'AlpiSafe en lit : ni auteur, ni adresse, ni heures de passage.
 */
import { isClock, type AgendaEvent } from "@/features/agenda/logique/ics";
import { writeCopy } from "@/features/carnet/logique/copie";
import { withoutPrivate } from "@/features/preparation-sorties/logique/sortie/on-device";
import { EMPTY_PREP, prepHref, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import type { Checkpoint } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { describeDate, parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { buildGpx, fileSlug } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import type { TrackRating } from "@/features/preparation-sorties/logique/sortie/rating";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { parseGpx } from "@/shared/gpx/parse";
import { frDonner as t } from "@/shared/i18n/fr-donner";

/** Le nom du fichier et ceux de ses segments disent souvent une date et des prénoms : le titre les remplace. */
function cleanTrack(text: string, title: string): string {
  const gpx = parseGpx(text);
  const segments = gpx.segments.map((segment) => ({ ...segment, name: null, points: segment.points.map((point) => ({ ...point, time: null })) }));
  return buildGpx({ name: title, gpx: { ...gpx, segments }, checkpoints: [] });
}

const stops = (list: Checkpoint[]) => list.map(({ id, index, name, origin }) => ({ id, index, name, origin }));
const cotation = ({ scale, grade, source, year }: TrackRating) => ({ scale, grade, source, year });

function givenPlace(place: PrepPlace | null, title: string): PrepPlace | null {
  if (!place) return null;
  const { kind, name, where, lat, lng, zoom, source, url } = place;
  return { kind, name: kind === "gpx" ? title : name, where, lat, lng, zoom, source, url };
}

function givenVariant(variant: SavedOuting["variant"], slug: string, title: string): SavedOuting["variant"] {
  if (!variant) return null;
  const { text, demo, prep, rating } = variant;
  return {
    fileName: `${slug}-variante.gpx`,
    text: cleanTrack(text, title),
    ...(demo && { demo }),
    ...(rating && { rating: cotation(rating) }),
    ...(prep && { prep: { checkpoints: stops(prep.checkpoints), tooFar: prep.tooFar, turn: { checkpoint: prep.turn.checkpoint, limit: prep.turn.limit } } }),
  };
}

/**
 * Liste permise, champ par champ : un champ ajouté plus tard à une sortie ne part pas tant qu'il n'est pas écrit ici.
 * Les refuges notés ne partent pas : leur fiche porte le jour de la copie, et se relit chez refuges.info.
 */
function toGive(outing: SavedOuting, id: string, now: Date): SavedOuting {
  const { title, main, variant, timing, planB, rating, details, prep } = withoutPrivate(outing);
  const slug = fileSlug(title);
  return {
    version: outing.version,
    id,
    savedAt: now.toISOString(),
    title,
    status: "preparation",
    done: null,
    main: main && { fileName: `${slug}.gpx`, text: cleanTrack(main.text, title), demo: main.demo },
    variant: givenVariant(variant, slug, title),
    timing: { start: timing.start, pause: timing.pause, pace: DEFAULT_TIMING.pace },
    checkpoints: stops(outing.checkpoints),
    tooFar: outing.tooFar,
    planB: { checkpoint: planB.checkpoint, limit: planB.limit, note: planB.note },
    rating: { activity: rating.activity, ...cotation(rating) },
    details: { area: details.area, date: "", days: details.days, participants: [], checks: {} },
    checklist: outing.checklist.map(({ label }) => ({ label, done: false })),
    pack: outing.pack.map(({ name, weight, count }) => ({ name, weight: weight && { grams: weight.grams, basis: weight.basis }, count })),
    huts: [],
    nights: [...outing.nights],
    dayStarts: [...outing.dayStarts],
    prep: prep && {
      ...EMPTY_PREP,
      place: givenPlace(prep.place, title),
      access: prep.access,
      triggers: prep.triggers,
      night: { ...EMPTY_PREP.night, planned: prep.night.planned, hut: prep.night.hut, ...(prep.night.hutId && { hutId: prep.night.hutId }) },
    },
  };
}

export function writeGiven(outing: SavedOuting, id: string, now: Date): { name: string; text: string } {
  const { text } = writeCopy([toGive(outing, id, now)], now, undefined, true);
  return { name: `alpisafe-preparation-${fileSlug(outing.title)}.json`, text };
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
