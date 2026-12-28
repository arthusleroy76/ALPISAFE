/**
 * Les 14 derniers jours d'après le modèle, à plusieurs altitudes d'une trace : demande, lecture et résumé par jour.
 * Seuils, limites et coût : `docs/superpowers/specs/2026-12-28-quatorze-derniers-jours-design.md`.
 */
import { sunTimes } from "@/features/preparation-sorties/logique/sortie/soleil";
import { isTimezone, number, record, roundPoint, type Point } from "./forecast";
import type { Level } from "./levels";

/** 13 jours passés et le jour en cours : deux semaines, au-delà le service compte plus d'un appel par lieu. */
export const PAST_DAYS = 14;
/** Seuil d'AlpiSafe pour dire qu'il a neigé un jour, sur la valeur brute du modèle. */
export const SNOW_DAY_CM = 1;

const FIELDS = {
  temperature_2m: ["temperature", "°C"], snowfall: ["snowfall", "cm"], rain: ["rain", "mm"], showers: ["showers", "mm"],
  wind_gusts_10m: ["gusts", "km/h"], wind_direction_10m: ["direction", "°"], freezing_level_height: ["freezing", "m"],
} as const;
export const PAST_VARIABLES = Object.keys(FIELDS) as (keyof typeof FIELDS)[];

export type PastHour = Record<(typeof FIELDS)[keyof typeof FIELDS][0], number | null>;
export type PastLevel = { level: Level; cell: Point; hours: PastHour[] };
export type Past = { timezone: string; times: number[]; levels: PastLevel[] };

export function pastUrl(base: string, levels: Level[]): string {
  const rounded = levels.map((level) => roundPoint({ lat: level.lat, lng: level.lng }));
  const url = new URL(`${base}/v1/forecast`);
  url.search = new URLSearchParams({
    latitude: rounded.map((p) => p.lat).join(","), longitude: rounded.map((p) => p.lng).join(","),
    elevation: levels.map((level) => String(Math.round(level.elevation))).join(","),
    hourly: PAST_VARIABLES.join(","), models: "dwd_icon_seamless", timeformat: "unixtime", timezone: "auto",
    past_days: String(PAST_DAYS - 1), forecast_days: "1",
  }).toString();
  return url.toString();
}

/** Un seul lieu revient comme un objet, plusieurs comme une liste dans l'ordre demandé. */
export function parsePast(raw: unknown, levels: Level[]): Past | null {
  const list = Array.isArray(raw) ? raw : [raw];
  if (list.length !== levels.length) return null;
  let timezone: string | null = null;
  let times: number[] | null = null;
  const read: PastLevel[] = [];
  for (const [index, entry] of list.entries()) {
    const data = record(entry);
    const hourly = record(data?.hourly);
    const units = record(data?.hourly_units);
    const stamps = hourly?.time;
    const lat = number(data?.latitude);
    const lng = number(data?.longitude);
    if (!data || !hourly || !isTimezone(data.timezone) || lat === null || lng === null) return null;
    if (!Array.isArray(stamps) || !stamps.length || !stamps.every((t) => number(t) !== null)) return null;
    if (times && (stamps.length !== times.length || stamps.some((t, i) => t !== times![i]))) return null;
    timezone ??= data.timezone;
    times ??= stamps as number[];
    const hours = stamps.map((_, at) => {
      const hour = {} as PastHour;
      for (const name of PAST_VARIABLES) {
        const [key, unit] = FIELDS[name];
        const values = hourly[name];
        hour[key] = Array.isArray(values) && values.length === stamps.length && units?.[name] === unit ? number(values[at]) : null;
      }
      return hour;
    });
    read.push({ level: levels[index], cell: { lat, lng }, hours });
  }
  return timezone && times ? { timezone, times, levels: read } : null;
}

export type Gust = { speed: number; direction: number | null; day: string };
export type PastDay = {
  key: string;
  /** Heures écoulées du jour, et celles où une valeur manque. */
  hours: number; missing: number;
  snowfall: number | null; rain: number | null; min: number | null; max: number | null; gust: Gust | null;
  freezing: { min: number; max: number } | null;
};
export type PastSummary = {
  days: PastDay[];
  /** Dernière suite de jours avec au moins `SNOW_DAY_CM` de neige. */
  snow: { total: number; from: string; to: string; during: Gust | null; since: Gust | null } | null;
  nights: { below: number; counted: number; uncounted: number };
  missing: number;
};

type Timed = PastHour & { time: number; day: string };

const known = (values: Array<number | null>) => values.filter((value): value is number => value !== null);
const sum = (values: number[]) => (values.length ? values.reduce((total, value) => total + value, 0) : null);

function strongest(hours: Timed[]): Gust | null {
  let found: Gust | null = null;
  for (const { gusts, direction, day } of hours) if (gusts !== null && (!found || gusts > found.speed)) found = { speed: gusts, direction, day };
  return found;
}

function dayOf(key: string, hours: Timed[]): PastDay {
  const values = (field: keyof PastHour) => known(hours.map((hour) => hour[field]));
  const temperatures = values("temperature");
  const freezing = values("freezing");
  // La direction et l'isotherme ne comptent pas : tous les modèles de l'assemblage ne les donnent pas.
  const missing = hours.filter((hour) => [hour.temperature, hour.snowfall, hour.rain, hour.showers, hour.gusts].includes(null)).length;
  return {
    key, hours: hours.length, missing,
    snowfall: sum(values("snowfall")),
    rain: sum([...values("rain"), ...values("showers")]),
    min: temperatures.length ? Math.min(...temperatures) : null,
    max: temperatures.length ? Math.max(...temperatures) : null,
    gust: strongest(hours),
    freezing: freezing.length ? { min: Math.min(...freezing), max: Math.max(...freezing) } : null,
  };
}

function lastSnow(days: PastDay[], hours: Timed[]): PastSummary["snow"] {
  const snowy = (day: PastDay | undefined) => (day?.snowfall ?? 0) >= SNOW_DAY_CM;
  let end = days.length - 1;
  while (end >= 0 && !snowy(days[end])) end -= 1;
  if (end < 0) return null;
  let start = end;
  while (snowy(days[start - 1])) start -= 1;
  const [from, to] = [days[start].key, days[end].key];
  return {
    total: days.slice(start, end + 1).reduce((total, day) => total + day.snowfall!, 0), from, to,
    during: strongest(hours.filter((hour) => hour.day >= from && hour.day <= to)),
    since: strongest(hours.filter((hour) => hour.day > to)),
  };
}

/** Du coucher au lever suivant, au point de l'étage. Une nuit incomplète n'est comptée que si elle est déjà passée sous 0 °C. */
function nightsBelowZero(keys: string[], hours: Timed[], { lat, lng }: Level, nowMs: number): PastSummary["nights"] {
  const nights = { below: 0, counted: 0, uncounted: 0 };
  for (let i = 0; i + 1 < keys.length; i += 1) {
    const set = sunTimes(keys[i], lat, lng).set;
    const rise = sunTimes(keys[i + 1], lat, lng).rise;
    if (!set || !rise || rise.getTime() > nowMs) continue;
    const night = hours.filter((hour) => hour.time * 1000 >= set.getTime() && hour.time * 1000 <= rise.getTime());
    const temperatures = known(night.map((hour) => hour.temperature));
    const below = temperatures.some((value) => value < 0);
    if (below) nights.below += 1;
    if (below || (night.length > 0 && temperatures.length === night.length)) nights.counted += 1;
    else nights.uncounted += 1;
  }
  return nights;
}

export function summarisePast({ level, hours }: PastLevel, times: number[], timeZone: string, nowMs: number): PastSummary {
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const elapsed: Timed[] = times
    .map((time, index) => ({ ...hours[index], time, day: dayKey.format(time * 1000) }))
    .filter((hour) => hour.time * 1000 <= nowMs);
  const keys = [...new Set(elapsed.map((hour) => hour.day))];
  const days = keys.map((key) => dayOf(key, elapsed.filter((hour) => hour.day === key)));
  return {
    days,
    snow: lastSnow(days, elapsed),
    nights: nightsBelowZero(keys, elapsed, level, nowMs),
    missing: days.reduce((total, day) => total + day.missing, 0),
  };
}
