/**
 * La météo aux heures de passage : ce qui est gardé, quand elle est périmée et les phrases montrées.
 * Sans calcul d'horaire ni de trace : la page hors ligne charge ce module ; les calculs sont dans `weather-passages.ts`.
 * Conception : docs/superpowers/specs/2027-01-01-heures-de-passage-dans-preparer-design.md.
 */
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { formatWhole, isTimezone, number, record } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { departure, shiftDay, shownStarts } from "@/features/preparation-sorties/logique/sortie/departs";
import { DAYS_MAX, parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { PACE_LIMITS, parseAmount, PAUSE_LIMITS, type Timing } from "@/features/preparation-sorties/logique/sortie/schedule";
import { frPassages as t } from "@/shared/i18n/fr-passages";
import { isDay } from "./prep";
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
/** Heures sans valeur : température, vent, rafales, précipitations, neige, code météo. */
export type PassageHoles = { t: number; w: number; g: number; p: number; s: number; c: number };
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

/** Une allure ou une pause hors bornes : aucun horaire, quelle que soit la trace. */
const timed = ({ pace, pause }: Timing) =>
  (["flatKmH", "ascentMH", "descentMH"] as const).every((key) => parseAmount(pace[key], PACE_LIMITS[key]) !== null)
  && (pause.trim() === "" || parseAmount(pause, PAUSE_LIMITS) !== null);

/** Ce qui manque et se voit sans lire la trace. */
export function passagesNeed(outing: Planned): Need | null {
  const { date } = outing.details;
  if (!isDay(date)) return "no-date";
  const days = parseDays(outing.details.days);
  if (days === null) return "no-days";
  if (!timed(outing.timing)) return "no-schedule";
  if (days === 1) return CLOCK.test(departure(outing)) ? null : "no-start";
  return nightsOf(outing).length === days - 1 ? null : "no-nights";
}

/* Lecture défensive : une ligne abîmée n'est jamais montrée comme complète, tout le bloc est alors à relire. */
const isText = (value: unknown): value is string => typeof value === "string";
const maybe = (value: unknown) => value === null || number(value) !== null;
const within = (value: unknown, min: number, max: number) => Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
/** En 2100 : au-delà, ou dans le désordre, une heure ne se met plus en toutes lettres. */
const TIME_MAX = 4_102_444_800;

function readLine(value: unknown, days: number): boolean {
  const line = record(value);
  if (!line || !within(line.day, 1, days) || !["Départ", "Arrivée", ""].includes(line.base as string) || !isText(line.name)) return false;
  const order = [line.from, line.a, line.b, line.to].map(number);
  if (!order.every((at, i) => at !== null && at > 0 && at < TIME_MAX && (i === 0 || at >= order[i - 1]!))) return false;
  if (!Array.isArray(line.ids) || !line.ids.every(isText) || !maybe(line.alt)) return false;
  if (line.gap === "altitude") return line.alt === null;
  const level = record(line.level);
  if (line.alt === null || !level || !["low", "mid", "high"].includes(level.role as string) || number(level.elevation) === null || number(line.away) === null) return false;
  if (line.gap === "hors") return true;
  const values = record(line.values);
  const holes = record(line.holes);
  return line.gap === undefined && !!values && !!holes
    && [values.tMin, values.tMax, values.wind, values.gust, values.rain, values.snow].every(maybe) && [0, 95, 96, null].includes(values.storm as number | null)
    && [holes.t, holes.w, holes.g, holes.p, holes.s, holes.c].every((x) => number(x) !== null);
}

export function readPassages(value: unknown): Passages | undefined {
  const data = record(value);
  if (!data || !isText(data.key) || !isTimezone(data.timezone) || !isDay(data.date) || !within(data.days, 1, DAYS_MAX) || number(data.more) === null) return undefined;
  const days = data.days as number;
  const { lines, unstarted, more } = data;
  if (!Array.isArray(unstarted) || !unstarted.every((day) => within(day, 1, days))) return undefined;
  if (!Array.isArray(lines) || lines.length > LINES_MAX || !lines.every((line) => readLine(line, days))) return undefined;
  /* Un jour sans ligne ni départ manquant passerait pour un jour sans rien à dire ; la borne des lignes, elle, peut en vider. */
  const covered = new Set([...unstarted, ...lines.map((line) => (line as PassageLine).day)]);
  return covered.size === days || (more as number) > 0 ? (data as unknown as Passages) : undefined;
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

export type PassageRow = { label: string; value: string; strong?: boolean };
/** Un point : son heure, ses valeurs ou la raison de leur absence, puis d'où elles sont lues. */
export type LineText = { time: string; note?: string; values: PassageRow[]; detail: string };

export function lineText(line: PassageLine, { timezone, date }: Passages): LineText {
  const local = (at: number) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at * 1000);
  /* Une heure d'un autre jour que celui de la ligne porte sa date. */
  const own = shiftDay(date, line.day - 1);
  const clock = (at: number) => {
    const [hour, minute] = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "numeric", minute: "2-digit", hourCycle: "h23" }).format(at * 1000).split(":");
    return `${Number(hour)}\u00a0h${minute === "00" ? "" : `\u00a0${minute}`}${local(at) === own ? "" : ` le ${longDate(local(at))}`}`;
  };
  const { base, a, b, from, to, alt, level, away, values, holes, gap } = line;
  const time = a !== b ? t.between(clock(a), clock(b)) : base === "Départ" ? t.noted(clock(a)) : t.around(clock(a));
  if (gap) return { time, note: gap === "altitude" ? t.noAltitude : t.outside, values: [], detail: "" };
  const end = Math.max(to, from + 3600);
  const difference = Math.round(alt!) - Math.round(level!.elevation);
  const far = Math.abs(difference) > FAR_M;
  const [role, read, point] = [t.roles[level!.role], formatWhole(level!.elevation), formatWhole(alt!)];
  const instants = (to - from) / 3600 + 1;
  const sums = (end - from) / 3600;
  /* Une valeur, ses trous comptés à côté ; sans elle, « non fourni » avec son accord. */
  const row = (found: number | null, write: (value: number) => string, missing: number, total: number, absent: string) =>
    (found === null ? absent : `${write(found)}${missing > 0 && missing < total ? t.holes(missing, total) : ""}`);
  const { tMin, tMax, wind, gust, rain, snow, storm } = values!;
  const speed = (value: number) => t.upTo(t.kmh(formatWhole(value)));
  const temperature = far ? t.temperatureFar
    : row(tMin === null || tMax === null ? null : 0, () => t.range(formatWhole(tMin!), formatWhole(tMax!)), holes!.t, instants, t.missingF);
  const rows: PassageRow[] = [
    { label: t.labels.temperature, value: temperature },
    { label: t.labels.wind, value: row(wind, speed, holes!.w, instants, t.missingM) },
    { label: t.labels.gust, value: row(gust, speed, holes!.g, sums, t.missingFp) },
    { label: t.labels.rain, value: row(rain, (value) => t.rain(decimal(value)), holes!.p, sums, t.missingFp) },
  ];
  /* Au-delà de l'écart d'altitude, la neige n'est pas dite ; sans neige ni trou, la ligne n'a rien à ajouter. */
  if (!far && (snow !== 0 || holes!.s > 0)) rows.push({ label: t.labels.snow, value: row(snow, (value) => t.snow(decimal(value)), holes!.s, sums, t.missingF) });
  rows.push({
    label: t.labels.storm,
    value: row(storm, (value) => (value === 96 ? t.hail : value ? t.storm : t.noStorm), holes!.c, sums, t.missingM),
    ...(storm ? { strong: true } : {}),
  });
  return {
    time, values: rows,
    detail: [
      t.hours(clock(from), clock(end)),
      difference === 0 ? t.readAtSame(role, read) : t.readAt(role, read, point, formatWhole(Math.abs(difference)), difference > 0),
      ...(away! >= AWAY_M ? [t.away(decimal(away! / 1000))] : []),
    ].join(" "),
  };
}
