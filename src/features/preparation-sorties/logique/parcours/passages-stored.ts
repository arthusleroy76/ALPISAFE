/**
 * La météo aux heures de passage : ce qui est gardé, quand elle est périmée et les phrases montrées.
 * Sans calcul d'horaire ni de trace : la page hors ligne charge ce module ; les calculs sont dans `weather-passages.ts`.
 * Conception : docs/superpowers/specs/2027-01-01-heures-de-passage-dans-preparer-design.md.
 */
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { formatWhole, isTimezone, number, record } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { departure, shiftDay, shownStarts } from "@/features/preparation-sorties/logique/sortie/departs";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frPassages as t } from "@/shared/i18n/fr-passages";
import { trackKey } from "./terrain";

/** Les points de passage n'ont pas de limite à eux : celle-ci borne la copie, et l'arrivée reste montrée. */
export const LINES_MAX = 100;
/** Trois choix d'AlpiSafe : au-delà, l'écart d'altitude, la distance et l'échéance changent ce qui est montré. */
export const FAR_M = 300;
export const AWAY_M = 2000;
export const LATE_HOURS = 78;

export type PassageValues = {
  tMin: number | null; tMax: number | null; wind: number | null; gust: number | null;
  /** Le plus fort cumul en une heure. */
  rain: number | null; snow: number | null;
  /** 0 : aucun code d'orage ; 96 : avec grêle ; `null` : aucun code fourni. */
  storm: 0 | 95 | 96 | null;
};
/** Heures sans valeur : température, vent, rafales, précipitations, code météo. */
export type PassageHoles = { t: number; w: number; g: number; p: number; c: number };
export type PassageLine = {
  day: number;
  base: "Départ" | "Arrivée" | "";
  /** Les points de passage qui composent la ligne : leur nom courant passe avant le nom gardé. */
  ids: string[];
  name: string;
  /** Bornes du passage, puis heures de prévision lues (secondes Unix). */
  a: number; b: number; from: number; to: number;
  alt: number | null;
  level: { role: "low" | "mid" | "high"; elevation: number } | null;
  /** Mètres à vol d'oiseau entre le point et l'étage lu. */
  away: number | null;
  values: PassageValues | null;
  holes: PassageHoles | null;
  gap?: "altitude" | "hors";
};
export type Passages = {
  /** Signature de ce dont les heures dépendent. */
  key: string;
  timezone: string;
  date: string;
  days: number;
  lines: PassageLine[];
  /** Les jours sans départ noté. */
  unstarted: number[];
  /** Points au-delà de `LINES_MAX`. */
  more: number;
};
export type Need = "no-date" | "no-days" | "no-start" | "no-nights" | "no-schedule";

type Planned = Pick<SavedOuting, "details" | "timing" | "dayStarts" | "rating" | "checkpoints" | "nights">;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const nightsOf = ({ checkpoints, nights }: Planned) => checkpoints.map((point) => point.id).filter((id) => nights.includes(id));

/** La date, les jours, les départs, l'horaire, l'activité, la place des points et les nuits. Jamais un nom. */
export function passagesKey(outing: Planned): string {
  const { details, timing, rating, checkpoints } = outing;
  const days = parseDays(details.days);
  const several = (days ?? 1) > 1;
  const starts = several ? Array.from({ length: days! }, (_, i) => shownStarts(outing)[i] ?? "") : [departure(outing)];
  return trackKey(JSON.stringify([
    details.date, days, starts, timing.pause, timing.pace, rating.activity,
    checkpoints.map((point) => [point.id, point.index]).sort(), several ? nightsOf(outing).sort() : [],
  ]));
}

/** Ce qui manque et se voit sans lire la trace. */
export function passagesNeed(outing: Planned): Need | null {
  const { date } = outing.details;
  if (!DAY.test(date)) return "no-date";
  const days = parseDays(outing.details.days);
  if (days === null) return "no-days";
  if (days === 1) return CLOCK.test(departure(outing)) ? null : "no-start";
  return nightsOf(outing).length === days - 1 ? null : "no-nights";
}

/* Lecture défensive : une ligne abîmée n'est jamais montrée comme complète, tout le bloc est alors à relire. */
const isText = (value: unknown): value is string => typeof value === "string";
const maybe = (value: unknown) => value === null || number(value) !== null;

function readLine(value: unknown): boolean {
  const line = record(value);
  if (!line || !Number.isInteger(line.day) || !["Départ", "Arrivée", ""].includes(line.base as string) || !isText(line.name)) return false;
  if (!Array.isArray(line.ids) || !line.ids.every(isText) || ![line.a, line.b, line.from, line.to].every((x) => number(x) !== null) || !maybe(line.alt)) return false;
  if (line.gap === "altitude") return line.alt === null;
  const level = record(line.level);
  if (line.alt === null || !level || !["low", "mid", "high"].includes(level.role as string) || number(level.elevation) === null || number(line.away) === null) return false;
  if (line.gap === "hors") return true;
  const values = record(line.values);
  const holes = record(line.holes);
  return line.gap === undefined && !!values && !!holes
    && [values.tMin, values.tMax, values.wind, values.gust, values.rain, values.snow].every(maybe) && [0, 95, 96, null].includes(values.storm as number | null)
    && [holes.t, holes.w, holes.g, holes.p, holes.c].every((x) => number(x) !== null);
}

export function readPassages(value: unknown): Passages | undefined {
  const data = record(value);
  if (!data || !isText(data.key) || !isTimezone(data.timezone) || !isText(data.date) || !DAY.test(data.date)) return undefined;
  const { lines, unstarted } = data;
  if (number(data.days) === null || number(data.more) === null || !Array.isArray(unstarted) || !unstarted.every(Number.isInteger)) return undefined;
  return Array.isArray(lines) && lines.length <= LINES_MAX && lines.every(readLine) ? (data as unknown as Passages) : undefined;
}

/** Le nom des points d'aujourd'hui ; le nom gardé si l'un d'eux n'y est plus. */
export function lineName(line: PassageLine, checkpoints: SavedOuting["checkpoints"]): string {
  const names = line.ids.map((id) => checkpoints.find((point) => point.id === id)?.name);
  if (!names.every(isText)) return line.name;
  return [line.base, ...names].filter(Boolean).join(" · ") || line.name;
}

export const dayTitle = ({ date }: Passages, day: number) => t.day(day, longDate(shiftDay(date, day - 1)));

export const isLate = (line: PassageLine, askedAt: number) => line.b > askedAt / 1000 + LATE_HOURS * 3600;

const decimal = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/** Les phrases d'un point : les heures, où la prévision est lue, puis température, vent, précipitations et orage. */
export function lineText(line: PassageLine, { timezone, date }: Passages): string[] {
  const local = (at: number) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at * 1000);
  /* Une heure d'un autre jour que celui de la ligne porte sa date. */
  const own = shiftDay(date, line.day - 1);
  const clock = (at: number) => {
    const [hour, minute] = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "numeric", minute: "2-digit", hourCycle: "h23" }).format(at * 1000).split(":");
    return `${Number(hour)} h${minute === "00" ? "" : ` ${minute}`}${local(at) === own ? "" : ` le ${longDate(local(at))}`}`;
  };
  const { a, b, from, to, alt, level, away, values, holes, gap } = line;
  const passage = a === b ? t.around(clock(a)) : t.between(clock(a), clock(b));
  if (gap === "altitude") return [passage, t.noAltitude];
  if (gap === "hors") return [passage, t.outside];
  const end = Math.max(to, from + 3600);
  const difference = Math.round(alt!) - Math.round(level!.elevation);
  const far = Math.abs(difference) > FAR_M;
  const [role, read, point] = [t.roles[level!.role], formatWhole(level!.elevation), formatWhole(alt!)];
  const instants = (to - from) / 3600 + 1;
  const sums = (end - from) / 3600;
  const missing = (count: number, total: number) => (count > 0 && count < total ? t.holes(count, total) : "");
  const { tMin, tMax, wind, gust, rain, snow, storm } = values!;
  const kmh = (value: number | null) => (value === null ? null : t.kmh(formatWhole(value)));
  return [
    passage,
    t.hours(clock(from), clock(end)),
    difference === 0 ? t.readAtSame(role, read, point) : t.readAt(role, read, point, formatWhole(Math.abs(difference)), difference > 0),
    ...(away! >= AWAY_M ? [t.away(decimal(away! / 1000))] : []),
    far ? t.temperatureFar : t.temperature(tMin === null || tMax === null ? "non fourni" : `${t.range(formatWhole(tMin), formatWhole(tMax))}${missing(holes!.t, instants)}`),
    t.wind(wind === null ? null : `${kmh(wind)}${missing(holes!.w, instants)}`, gust === null ? null : `${kmh(gust)}${missing(holes!.g, sums)}`),
    `${t.rain(rain === null ? null : decimal(rain))}${!far && snow !== null && snow > 0 ? t.snow(decimal(snow)) : ""}${rain === null ? "" : missing(holes!.p, sums)}`,
    storm === null ? t.stormMissing : `${storm === 96 ? t.hail : storm ? t.storm : t.noStorm}${missing(holes!.c, sums)}`,
  ];
}
