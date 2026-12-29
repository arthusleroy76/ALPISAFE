/**
 * Les valeurs du modèle aux altitudes de la trace, pour le jour de la sortie et la nuit d'avant.
 * Rien n'est jugé : des valeurs, leur heure, et ce qui manque.
 */
import type { LevelHour, LevelsForecast } from "@/features/meteo-avalanches/meteo/logique/levels";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { formatHour, formatWhole } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { zonedTime } from "@/features/meteo-avalanches/meteo/logique/passage";
import { topTexts as t } from "@/shared/i18n/fr-point-haut";
import { CLOCK, DEFAULT_START, shiftDay, shownDays, STORM_CODES, type DayPart, type During, type LevelSummary, type Reading, type TopRead, type TopValues } from "./weather-top";

/** Domaine de l'indice de refroidissement éolien d'Environnement Canada (formule JAG/TI 2001) : °C, km/h à 10 m. */
export const FEELS_MAX_TEMPERATURE = 0;
export const FEELS_MIN_WIND = 5;
/** La nuit montrée : de cette heure, la veille, à `DEFAULT_START`. Ces bornes sont un choix d'AlpiSafe. */
export const NIGHT_FROM = "18:00";

export function windChill(temperature: number | null, wind: number | null): number | null {
  if (temperature === null || wind === null || temperature > FEELS_MAX_TEMPERATURE || wind < FEELS_MIN_WIND) return null;
  const v = wind ** 0.16;
  return 13.12 + 0.6215 * temperature - 11.37 * v + 0.3965 * temperature * v;
}

const known = (values: (number | null | undefined)[]) => values.filter((value): value is number => typeof value === "number");
const lowest = (values: (number | null | undefined)[]) => (known(values).length ? Math.min(...known(values)) : null);
const highest = (values: (number | null | undefined)[]) => (known(values).length ? Math.max(...known(values)) : null);

/** La première heure qui porte l'extrême, ou rien. */
function extreme(rows: { time: number; value: number | null | undefined }[], pick: (...values: number[]) => number): Reading {
  const values = known(rows.map((row) => row.value));
  if (!values.length) return { value: null, time: null };
  const value = pick(...values);
  return { value, time: rows.find((row) => row.value === value)!.time };
}

/** Les valeurs d'un jour, et le nombre d'heures que la prévision en couvre. */
function summarizeDay(forecast: LevelsForecast, day: string): (DayPart & { covered: number }) | null {
  const { timezone, times } = forecast;
  const dayFrom = zonedTime(day, "00:00", 0, timezone);
  const dayTo = zonedTime(shiftDay(day, 1), "00:00", 0, timezone);
  if (dayFrom === null || dayTo === null) return null;
  const today = times.flatMap((time, index) => (time >= dayFrom && time < dayTo ? [index] : []));
  const expected = Math.round((dayTo - dayFrom) / 3600);

  const levels = forecast.levels.map(({ level, hours }): LevelSummary => {
    const rows = today.map((index) => ({ time: times[index], hour: hours[index] }));
    const read = (key: keyof LevelHour) => rows.map(({ hour }) => hour[key]);
    /** Heures du jour sans la valeur, qu'elles manquent dans la réponse ou dans sa colonne. */
    const holes = (key: keyof LevelHour) => expected - known(read(key)).length;
    return {
      role: level.role as LevelSummary["role"],
      elevation: level.elevation,
      expected,
      missing: holes("temperature"),
      gustMissing: holes("gusts"),
      feelsMissing: expected - rows.filter(({ hour }) => hour.temperature !== null && hour.wind !== null).length,
      freezingMissing: holes("freezing"),
      codeMissing: holes("code"),
      capeMissing: holes("cape"),
      temperatureMin: lowest(read("temperature")),
      temperatureMax: highest(read("temperature")),
      feels: extreme(rows.map(({ time, hour }) => ({ time, value: windChill(hour.temperature, hour.wind) })), Math.min),
      gust: extreme(rows.map(({ time, hour }) => ({ time, value: hour.gusts })), Math.max),
      freezingMin: lowest(read("freezing")),
      freezingMax: highest(read("freezing")),
    };
  });

  const codes = today.map((index) => ({ time: times[index], codes: known(forecast.levels.map(({ hours }) => hours[index].code)) }));

  return {
    day,
    covered: today.length,
    levels,
    storm: {
      hours: codes.flatMap(({ time, codes: found }) => {
        const storms = found.filter((code) => STORM_CODES.includes(code));
        return storms.length ? [{ time, code: Math.max(...storms) }] : [];
      }),
      known: codes.filter((entry) => entry.codes.length).length,
      expected,
    },
    cape: extreme(forecast.levels.flatMap(({ hours }) => today.map((index) => ({ time: times[index], value: hours[index].cape }))), Math.max),
  };
}

type Planned = { days: number[]; late?: number; back?: number };

/** Du départ au retour estimés, ou rien. */
export function outingWindow(outingDay: string, departure: string, passage: Planned | null, timezone: string) {
  if (passage?.back === undefined) return null;
  const from = zonedTime(outingDay, departure, 0, timezone);
  const to = zonedTime(outingDay, departure, passage.back, timezone);
  return from === null || to === null ? null : { from, to };
}

/** Les heures pleines qui encadrent la sortie : mieux vaut une heure de plus qu'une de moins. */
function summarizeDuring({ times, levels }: LevelsForecast, { from, to }: { from: number; to: number }) {
  const [first, last] = [Math.floor(from / 3600) * 3600, Math.ceil(to / 3600) * 3600];
  const hours = levels[levels.length - 1].hours;
  const rows = times.flatMap((time, index) => (time >= first && time <= last ? [{ time, ...hours[index] }] : []));
  const expected = (last - first) / 3600 + 1;
  return {
    from, to, expected,
    missing: expected - rows.filter((row) => row.temperature !== null && row.wind !== null).length,
    feels: extreme(rows.map((row) => ({ time: row.time, value: windChill(row.temperature, row.wind) })), Math.min),
  };
}

export function duringText({ from, to, feels, missing, expected }: During, timezone: string): string {
  const dayOf = (at: number) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at * 1000);
  /* Le départ et le retour gardent leurs minutes : « 8 h 30 ». */
  const clock = (at: number) => new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "numeric", minute: "2-digit", hourCycle: "h23" }).format(at * 1000).replace(":", " h ");
  const back = dayOf(to) === dayOf(from) ? clock(to) : `${clock(to)} le ${longDate(dayOf(to))}`;
  const found = feels.value !== null && feels.time !== null
    ? `${formatWhole(feels.value)} ${t.at(formatHour(feels.time, timezone))}`
    : missing ? t.missing : t.feelsNone;
  return t.during(clock(from), back, missing > 0 ? `${found} (${t.holes(missing, expected)})` : found);
}

/**
 * La fenêtre de nuit : de 18 h la veille du passage à 6 h, arrêtée à la borne tardive du passage si elle tombe avant.
 * À cheval sur minuit, c'est la nuit qui précède cette borne tardive.
 */
export function nightWindow(outingDay: string, departure: string, passage: Planned | null, timezone: string) {
  const day = shownDays(outingDay, passage).at(-1)!;
  const from = zonedTime(shiftDay(day, -1), NIGHT_FROM, 0, timezone);
  const six = zonedTime(day, DEFAULT_START, 0, timezone);
  if (from === null || six === null) return null;
  const late = passage?.late === undefined ? null : zonedTime(outingDay, departure, passage.late, timezone);
  const cut = late !== null && late < six;
  const to = cut ? late : six;
  const until = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(to * 1000);
  return { from, to, until, ...(cut ? { cut } : {}) };
}

/** `null` : la prévision ne couvre aucune heure des jours à montrer, ou le jour n'existe pas. */
export function summarizeTop(forecast: LevelsForecast, outingDay: string, departure: string, passage: Planned | null = null, trip = 1): TopValues | null {
  const { timezone, times } = forecast;
  const start = CLOCK.test(departure) ? departure : "";
  // Sans étage haut, le milieu passerait pour le point haut.
  if (forecast.levels.at(-1)?.level.role !== "high") return null;
  const several = trip > 1;
  const read = shownDays(outingDay, passage, trip).map((day) => summarizeDay(forecast, day));
  // Les jours d'un séjour au-delà de la prévision ne sont pas montrés : ils sont dits non couverts.
  const parts = several ? read.filter((part) => part !== null && part.covered > 0) : read;
  if (!parts.every((part) => part !== null) || !parts.some((part) => part.covered) || (several && parts[0].day !== outingDay)) return null;
  const [first, ...more] = parts.map(({ day, levels, storm, cape }): DayPart => ({ day, levels, storm, cape }));
  const window = nightWindow(outingDay, start, passage, timezone);
  if (!window) return null;
  const { from, to } = window;
  const out = outingWindow(outingDay, start, passage, timezone);

  const high = forecast.levels[forecast.levels.length - 1].hours;
  const night = times.flatMap((time, index) => (time >= from && time <= to ? [high[index]] : []));
  const nightHours = Math.floor((to - from) / 3600) + 1;
  const temperatures = night.map((hour) => hour.temperature);
  const freezing = night.map((hour) => hour.freezing);
  const clouds = known(night.map((hour) => hour.cloud));

  return {
    ...first,
    timezone,
    start,
    basis: several ? "sejour" : passage ? "passage" : "depart",
    ...(more.length ? { more } : {}),
    ...(out ? { during: summarizeDuring(forecast, out) } : {}),
    night: {
      ...window,
      expected: nightHours,
      missing: nightHours - known(temperatures).length,
      freezingMissing: nightHours - known(freezing).length,
      cloudMissing: nightHours - clouds.length,
      temperatureMin: lowest(temperatures),
      temperatureMax: highest(temperatures),
      freezingMin: lowest(freezing),
      freezingMax: highest(freezing),
      cloud: clouds.length ? Math.round(clouds.reduce((sum, value) => sum + value, 0) / clouds.length) : null,
    },
  };
}

/** Les jours d'une sortie de plusieurs jours que les valeurs montrées ne couvrent pas. */
export function uncoveredDays({ shown, outing, days }: { shown: string[]; outing: string; days: number | null }): string[] | null {
  const later = (days ?? 1) > 1 ? Array.from({ length: days! }, (_, i) => shiftDay(outing, i)).filter((day) => !shown.includes(day)) : [];
  return later.length ? later : null;
}

/** Ce que l'étape montre : la réponse en mémoire pour le jour choisi, sinon la copie gardée. */
export function viewTop({ live, day, start, passage = null, trip = 1, stored }: { live: LevelsForecast | null; day: string; start: string; passage?: Planned | null; trip?: number; stored: TopRead | null }) {
  const values = live ? summarizeTop(live, day, start, passage, trip) : null;
  return { values, stored: values ? null : stored, uncovered: !!live && !values };
}
