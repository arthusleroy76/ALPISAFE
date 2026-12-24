/**
 * Nuages par couche, pluie ou neige, soleil, orage et vent en altitude libre d'un point : demande et lecture.
 * Définitions et couverture observée : `docs/sources-et-licences.md`, section Open-Meteo.
 */
import { FORECAST_DAYS, isTimezone, number, record, roundPoint, type Point } from "./forecast";

/** Dix variables : une de plus et la demande compte pour plusieurs appels. */
export const ALOFT_VARIABLES = [
  "cloud_cover_low", "cloud_cover_mid", "cloud_cover_high", "sunshine_duration", "precipitation_probability",
  "snowfall_height", "cape", "wind_speed_700hPa", "wind_direction_700hPa", "geopotential_height_700hPa",
] as const;

export function aloftUrl(base: string, point: Point): string {
  const { lat, lng } = roundPoint(point);
  const url = new URL(`${base}/v1/forecast`);
  url.search = new URLSearchParams({
    latitude: lat, longitude: lng, hourly: ALOFT_VARIABLES.join(","), models: "dwd_icon_seamless",
    timeformat: "unixtime", timezone: "auto", forecast_days: String(FORECAST_DAYS),
  }).toString();
  return url.toString();
}

/** `null` : le modèle ne donne pas cette valeur. Rien n'est complété. */
export type AloftHour = {
  cloudLow: number | null; cloudMid: number | null; cloudHigh: number | null;
  /** Secondes de soleil de l'heure précédente. */
  sunshine: number | null;
  probability: number | null; snowLine: number | null; cape: number | null;
  wind: number | null; direction: number | null;
  /** Altitude, au-dessus de la mer, de la surface à 700 hPa où le vent est donné. */
  windHeight: number | null;
};
export type AloftForecast = { timezone: string; times: number[]; hours: AloftHour[] };

const FIELDS: Record<(typeof ALOFT_VARIABLES)[number], [keyof AloftHour, string]> = {
  cloud_cover_low: ["cloudLow", "%"], cloud_cover_mid: ["cloudMid", "%"], cloud_cover_high: ["cloudHigh", "%"],
  sunshine_duration: ["sunshine", "s"], precipitation_probability: ["probability", "%"], snowfall_height: ["snowLine", "m"], cape: ["cape", "J/kg"],
  wind_speed_700hPa: ["wind", "km/h"], wind_direction_700hPa: ["direction", "°"], geopotential_height_700hPa: ["windHeight", "m"],
};

export function parseAloft(raw: unknown): AloftForecast | null {
  const data = record(raw);
  const hourly = record(data?.hourly);
  const units = record(data?.hourly_units);
  const times = hourly?.time;
  if (!data || !hourly || !isTimezone(data.timezone) || !Array.isArray(times) || !times.length || !times.every((t) => number(t) !== null)) return null;
  const columns = ALOFT_VARIABLES.map((name) => {
    const [key, unit] = FIELDS[name];
    const values = hourly[name];
    const usable = Array.isArray(values) && values.length === times.length && units?.[name] === unit;
    return [key, usable ? (values as unknown[]) : null] as const;
  });
  const hours = times.map((_, index) => {
    const hour = {} as AloftHour;
    for (const [key, values] of columns) hour[key] = values ? number(values[index]) : null;
    return hour;
  });
  if (hours.every((hour) => Object.values(hour).every((value) => value === null))) return null;
  return { timezone: data.timezone, times: times as number[], hours };
}
