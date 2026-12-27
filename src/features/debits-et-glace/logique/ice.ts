/**
 * Repère de gel : la température de l'air du modèle Open-Meteo sur les sept derniers jours, à l'altitude du départ.
 * C'est un calcul de modèle, jamais une mesure, et jamais l'état de la glace : une cascade se forme selon son exposition,
 * son alimentation en eau et le vent, que ce repère ne voit pas.
 * Conception et conditions : `docs/superpowers/specs/2026-12-22-conditions-hors-neige-design.md`.
 */
import { number, record, roundPoint, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

export const ICE_DAYS = 7;
/** Même assemblage de modèles que la prévision du point. */
const SEAMLESS = "dwd_icon_seamless";
/** En dessous de ce nombre d'heures connues sur 24, la tranche est dite incomplète. */
export const ICE_MIN_HOURS = 20;

export type IceHour = { time: number; temperature: number | null };
export type IceSeries = { elevation: number | null; hours: IceHour[] };
export type FrostBlock = { start: number; end: number; min: number | null; max: number | null; hoursBelowZero: number; hoursKnown: number; incomplete: boolean };

export function iceUrl(base: string, point: Point, elevation: number | null): string {
  const { lat, lng } = roundPoint(point);
  const url = new URL(`${base}/v1/forecast`);
  const params: Record<string, string> = {
    latitude: lat, longitude: lng, hourly: "temperature_2m", models: SEAMLESS,
    timeformat: "unixtime", timezone: "GMT", past_days: String(ICE_DAYS), forecast_days: "1",
  };
  if (elevation !== null) params.elevation = String(Math.round(elevation));
  url.search = new URLSearchParams(params).toString();
  return url.toString();
}

export function parseIce(raw: unknown): IceSeries | null {
  const root = record(raw);
  const hourly = record(root?.hourly);
  const units = record(root?.hourly_units);
  if (!hourly || !Array.isArray(hourly.time) || !Array.isArray(hourly.temperature_2m)) return null;
  if (units && units.temperature_2m !== "°C") return null;
  const times = hourly.time as unknown[];
  const temps = hourly.temperature_2m as unknown[];
  const hours: IceHour[] = [];
  for (let i = 0; i < times.length; i += 1) {
    const time = number(times[i]);
    if (time !== null) hours.push({ time, temperature: number(temps[i]) });
  }
  return hours.length ? { elevation: number(root?.elevation), hours } : null;
}

/** `count` tranches de 24 h qui finissent à `nowSeconds` ; la plus ancienne d'abord. Les heures à venir sont laissées de côté. */
export function frostBlocks(series: IceSeries, nowSeconds: number, count = ICE_DAYS): FrostBlock[] {
  const blocks: FrostBlock[] = [];
  for (let k = 0; k < count; k += 1) {
    const start = nowSeconds + 1 - (count - k) * 86400;
    const end = start + 86400;
    const values = series.hours.filter((h) => h.time >= start && h.time < end && h.temperature !== null).map((h) => h.temperature as number);
    blocks.push({
      start, end,
      min: values.length ? Math.min(...values) : null,
      max: values.length ? Math.max(...values) : null,
      hoursBelowZero: values.filter((v) => v < 0).length,
      hoursKnown: values.length,
      incomplete: values.length < ICE_MIN_HOURS,
    });
  }
  return blocks;
}
