/** Ce que la sortie sait déjà dire à un appel, et le message à donner au proche. Rien n'est envoyé d'ici. */
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { ACTIVITIES } from "@/features/preparation-sorties/logique/sortie/rating";
import { passageRange } from "@/features/preparation-sorties/logique/sortie/schedule";
import { horaireOf, returnHome } from "@/features/preparation-sorties/logique/parcours/horaire";
import { parseGpx } from "@/shared/gpx/parse";
import type { TrackSegment } from "@/shared/gpx/types";
import { frSecours as t } from "@/shared/i18n/fr-secours";
import { numbersFor, type Numbers } from "./numbers";

export type Fact = { label: string; text: string };

const clock = (value: string) => value.replace(":", " h ");

let parsed: { text: string; segments: TrackSegment[] | null } | null = null;

/** La dernière trace lue est gardée : une frappe dans un champ ne la relit pas. */
function readSegments(outing: SavedOuting): TrackSegment[] | null {
  if (!outing.main) return null;
  const { text } = outing.main;
  if (parsed?.text !== text) {
    try {
      parsed = { text, segments: parseGpx(text).segments };
    } catch {
      parsed = { text, segments: null };
    }
  }
  return parsed.segments;
}

function placeName(outing: SavedOuting): string {
  const place = outing.prep?.place;
  return place ? [place.name, place.where].filter(Boolean).join(", ") : t.facts.noPlace;
}

function start(outing: SavedOuting, segments: TrackSegment[] | null): Fact {
  const first = segments?.[0]?.points[0];
  if (first) return { label: t.facts.start, text: t.facts.coordinates(first.lat, first.lon, first.ele) };
  const place = outing.prep?.place;
  // Le centre d'un massif n'est le départ de personne.
  return place && place.kind !== "massif"
    ? { label: t.facts.notedPlace, text: t.facts.coordinates(place.lat, place.lng, null) }
    : { label: t.facts.start, text: t.facts.noCoordinates };
}

export function callFacts(outing: SavedOuting): Fact[] {
  const segments = readSegments(outing);
  const heights = segments?.flatMap((segment) => segment.points.flatMap((point) => (point.ele === null ? [] : [point.ele]))) ?? [];
  const activity = ACTIVITIES.find((item) => item.id === outing.rating.activity)?.label;
  const people = outing.details.participants.length;
  return [
    { label: t.facts.place, text: placeName(outing) },
    { label: t.facts.route, text: segments ? t.facts.withTrack(outing.title) : t.facts.noTrack(outing.title) },
    ...(activity ? [{ label: t.facts.activity, text: activity }] : []),
    { label: t.facts.people, text: people ? t.facts.counted(people) : t.facts.noPeople },
    start(outing, segments),
    { label: t.facts.altitude, text: heights.length ? t.facts.highest(Math.round(heights.reduce((a, b) => Math.max(a, b)))) : t.facts.noAltitude },
  ];
}

const daysOf = (outing: SavedOuting) => parseDays(outing.details.days) ?? 1;
/** Sur plusieurs jours, le départ noté pour le premier passe avant celui du parcours. */
export const departure = (outing: SavedOuting) => (daysOf(outing) > 1 && outing.dayStarts[0]) || outing.timing.start;

/** Le retour au départ de la trace : mêmes calculs et mêmes conditions que l'horaire du parcours. */
export function estimatedReturn(outing: SavedOuting): string | null {
  const read = horaireOf(outing);
  const { start } = outing.timing;
  if (read.status !== "ok" || !start) return null;
  const { walk } = returnHome(read, outing);
  const range = walk && passageRange(start, walk.low, walk.high);
  return range ? `${range.text}${range.nextDays ? t.daysLater(range.nextDays) : ""}` : null;
}

export type Worry = {
  time: string;
  /** Le jour noté quand il vaut encore. */
  day: string;
  /** Pourquoi le jour noté n'est plus utilisé. */
  ignored: "un-jour" | "avant" | null;
  missingDay: boolean;
  early: boolean;
};

export function worryOf(outing: SavedOuting): Worry {
  const { worryAt: time = "", worryDay = "" } = outing.prep?.rescue ?? {};
  const several = daysOf(outing) > 1;
  const { date } = outing.details;
  const ignored = !worryDay ? null : !several ? "un-jour" : date && worryDay < date ? "avant" : null;
  const day = ignored ? "" : worryDay;
  const start = departure(outing);
  const firstDay = !several || (!!date && day === date);
  return { time, day, ignored, missingDay: several && !!time && !day, early: !!time && !!start && firstDay && time < start };
}

export function worryText(outing: SavedOuting): string | null {
  const { time, day, missingDay } = worryOf(outing);
  if (!time) return null;
  if (day) return t.worryOn(longDate(day), clock(time));
  return missingDay ? t.worryNoDay(clock(time)) : clock(time);
}

export const calledText = (numbers: Numbers) => numbers.rows.map((row) => `${row.country} : ${row.text}`).join(" ; ");

export function familyMessage(outing: SavedOuting, zones: readonly string[], now: Date): string {
  const { details, prep } = outing;
  const period = prep?.period;
  const when = details.date ? longDate(details.date) : period ? t.message.between(longDate(period.from), longDate(period.to)) : t.message.noDate;
  const start = departure(outing);
  const back = estimatedReturn(outing);
  const worry = worryText(outing);
  const numbers = numbersFor(zones);
  return [
    t.message.title(outing.title),
    t.message.where(placeName(outing)),
    t.message.when(when, daysOf(outing), start ? clock(start) : ""),
    t.message.people(details.participants.length),
    back ? t.message.back(back) : "",
    worry ? t.message.worry(worry, calledText(numbers)) : t.message.noWorry(calledText(numbers)),
    t.abroad,
    zones.includes("suisse") ? t.abroadSwiss : "",
    numbers.unknown ? t.numbers.unknown : "",
    t.message.say,
    // Le nombre de personnes est déjà dit plus haut.
    ...callFacts(outing).filter((fact) => fact.label !== t.facts.people).map((fact) => `- ${fact.label} : ${fact.text}`),
    t.message.written(longDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`)),
  ].filter(Boolean).join("\n");
}
