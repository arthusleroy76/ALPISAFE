/**
 * Écart entre les scénarios d'ICON-EU (ensemble du DWD, par Open-Meteo) : demande et lecture, par jour.
 * Un écart entre scénarios n'est pas une probabilité vérifiée. Coût et licence : `docs/sources-et-licences.md`.
 */
import { groupByDay, isTimezone, number, record, roundPoint, type Point } from "./forecast";

/** Deux variables au plus : une demande de 5 jours a été comptée 8 appels le 27/12/2026. */
const VARIABLES = [
  { key: "gusts", name: "wind_gusts_10m", unit: "km/h" },
  { key: "precipitation", name: "precipitation", unit: "mm" },
] as const;
type Key = (typeof VARIABLES)[number]["key"];
const DAYS = 5;

export function ensembleUrl(base: string, point: Point): string {
  const { lat, lng } = roundPoint(point);
  const url = new URL(`${base}/v1/ensemble`);
  url.search = new URLSearchParams({
    latitude: lat, longitude: lng, hourly: VARIABLES.map((variable) => variable.name).join(","), models: "icon_eu",
    forecast_days: String(DAYS), timeformat: "unixtime", timezone: "auto",
  }).toString();
  return url.toString();
}

/** Heure du calcul, sans coordonnées : la réponse de l'ensemble ne la porte pas. */
export const ensembleMetaUrl = (base: string) => `${base}/data/dwd_icon_eu_eps_native/static/meta.json`;

/**
 * `min`/`max` : les deux scénarios extrêmes. `trimmed` : les extrêmes qui restent une fois retirés `cut` scénarios
 * de chaque côté (un dixième), des valeurs réelles et non des centiles interpolés. `null` : moins de dix scénarios.
 */
export type Range = { min: number; max: number; trimmed: { cut: number; low: number; high: number } | null };

function range(totals: number[]): Range {
  const sorted = [...totals].sort((a, b) => a - b);
  const cut = Math.floor(sorted.length / 10);
  const last = sorted.length - 1;
  return { min: sorted[0], max: sorted[last], trimmed: cut ? { cut, low: sorted[cut], high: sorted[last - cut] } : null };
}
export type EnsembleDay = { key: string; label: string } & Record<Key, Range | null>;
export type Ensemble = { timezone: string; members: number; days: EnsembleDay[] };

export function parseEnsemble(raw: unknown): Ensemble | null {
  const data = record(raw);
  const hourly = record(data?.hourly);
  const units = record(data?.hourly_units);
  const times = hourly?.time;
  if (!data || !hourly || !isTimezone(data.timezone) || !Array.isArray(times) || !times.length || !times.every((t) => number(t) !== null)) return null;

  /** Une colonne par scénario : le témoin porte le nom de la variable, les autres `_memberNN`. */
  const members = VARIABLES.map(({ key, name, unit }) => {
    const pattern = new RegExp(`^${name}(_member\\d+)?$`);
    const columns = Object.keys(hourly)
      .filter((column) => pattern.test(column) && units?.[column] === unit)
      .map((column) => hourly[column])
      .filter((values): values is unknown[] => Array.isArray(values) && values.length === times.length);
    return { key, columns };
  });
  const count = Math.max(...members.map(({ columns }) => columns.length));
  if (count < 2) return null;

  const hours = (times as number[]).map((time, index) => ({ time, index }));
  const days = groupByDay(hours, data.timezone).map((day) => {
    const ranges = {} as Record<Key, Range | null>;
    for (const { key, columns } of members) {
      // Un jour où il manque une heure à un scénario ne donne rien : un cumul partiel serait trop bas.
      const perMember = columns.map((column) => day.hours.map(({ index }) => number(column[index])));
      const complete = day.hours.length >= 23 && columns.length === count && perMember.every((values) => values.every((v) => v !== null));
      if (!complete) {
        ranges[key] = null;
        continue;
      }
      // Rafales : la plus forte du jour ; précipitations : le cumul du jour.
      const totals = (perMember as number[][]).map((values) =>
        key === "gusts" ? Math.max(...values) : Math.round(values.reduce((sum, v) => sum + v, 0) * 100) / 100);
      ranges[key] = range(totals);
    }
    return { key: day.key, label: day.label, ...ranges };
  });
  return days.some((day) => day.gusts || day.precipitation) ? { timezone: data.timezone, members: count, days } : null;
}
