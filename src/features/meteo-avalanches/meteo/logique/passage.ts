/**
 * La prévision d'un point, lue aux heures de passage estimées d'une sortie.
 * Ce n'est pas la météo de chaque point de passage : une seule prévision, celle du point choisi.
 */
import type { Forecast, Hour } from "./forecast";

const HOUR_S = 3600;

/** Décalage du fuseau à un instant donné, en secondes. */
function offsetAt(timeZone: string, unix: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(unix * 1000));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) / 1000 - unix;
}

/** Instant (secondes Unix) de « date, heure de départ + minutes » dans le fuseau du point, ou `null` si la saisie est illisible. */
export function zonedTime(date: string, start: string, minutes: number, timeZone: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(start);
  if (!d || !t || !Number.isFinite(minutes)) return null;
  const day = new Date(Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3])));
  if (day.toISOString().slice(0, 10) !== date) return null;
  const local = day.getTime() / 1000 + Number(t[1]) * 3600 + Number(t[2]) * 60 + minutes * 60;
  // Deux passes : le décalage se lit à l'instant cherché, qui n'est pas connu d'avance.
  const first = local - offsetAt(timeZone, local);
  return local - offsetAt(timeZone, first);
}

export type PassageInput = { date: string; start: string; severalDays: boolean };
export type PassageRow = { name: string; minutes: number | null };
export type PassageStop = { name: string; time: number | null; hour: Hour | null; missing: "sans-horaire" | "hors-prevision" | null };
export type PassageAnswer =
  | { status: "ok"; stops: PassageStop[] }
  | { status: "no-date" | "no-start" | "several-days" };

/** L'heure de prévision la plus proche, à une demi-heure près au plus : au-delà, rien n'est affiché. */
export function passageForecast(forecast: Forecast, input: PassageInput, rows: PassageRow[]): PassageAnswer {
  if (input.severalDays) return { status: "several-days" };
  if (!input.date || zonedTime(input.date, "00:00", 0, forecast.timezone) === null) return { status: "no-date" };
  if (zonedTime(input.date, input.start, 0, forecast.timezone) === null) return { status: "no-start" };
  const stops = rows.map((row): PassageStop => {
    const time = row.minutes === null ? null : zonedTime(input.date, input.start, row.minutes, forecast.timezone);
    if (time === null) return { name: row.name, time: null, hour: null, missing: "sans-horaire" };
    const nearest = forecast.hours.reduce<Hour | null>((best, h) => (best === null || Math.abs(h.time - time) < Math.abs(best.time - time) ? h : best), null);
    const close = nearest !== null && Math.abs(nearest.time - time) <= HOUR_S / 2;
    return { name: row.name, time, hour: close ? nearest : null, missing: close ? null : "hors-prevision" };
  });
  return { status: "ok", stops };
}
