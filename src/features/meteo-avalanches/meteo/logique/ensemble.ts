/**
 * Écart entre scénarios (ensembles servis par Open-Meteo) : rafales et précipitations d'ICON-EU, neige fraîche du
 * modèle le plus fin. Demande et lecture, par jour.
 * Un écart entre scénarios n'est pas une probabilité vérifiée. Coût et licence : `docs/sources-et-licences.md`.
 */
import { groupByDay, isTimezone, number, record, roundPoint, type Point } from "./forecast";

/** Deux variables pour ICON-EU : une demande de 5 jours a été comptée 8 appels le 27/12/2026. */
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

type Reply = { timezone: string; data: Record<string, unknown>; hourly: Record<string, unknown>; units: Record<string, unknown> | null; times: number[] };

function readReply(raw: unknown): Reply | null {
  const data = record(raw);
  const hourly = record(data?.hourly);
  const times = hourly?.time;
  if (!data || !hourly || !isTimezone(data.timezone) || !Array.isArray(times) || !times.length || !times.every((t) => number(t) !== null)) return null;
  return { timezone: data.timezone, data, hourly, units: record(data.hourly_units), times: times as number[] };
}

/** Une colonne par scénario : le témoin porte le nom de la variable, les autres `_memberNN`. */
function memberColumns({ hourly, units, times }: Reply, name: string, unit: string): unknown[][] {
  const pattern = new RegExp(`^${name}(_member\\d+)?$`);
  return Object.keys(hourly)
    .filter((column) => pattern.test(column) && units?.[column] === unit)
    .map((column) => hourly[column])
    .filter((values): values is unknown[] => Array.isArray(values) && values.length === times.length);
}

const daysOf = ({ times, timezone }: Reply) => groupByDay(times.map((time, index) => ({ time, index })), timezone);
type ReplyDay = ReturnType<typeof daysOf>[number];

/** Les valeurs horaires de chaque scénario sur un jour. Une heure manquante ne donne rien : un cumul partiel serait trop bas. */
function dayValues(columns: unknown[][], day: ReplyDay): number[][] | null {
  const perMember = columns.map((column) => day.hours.map(({ index }) => number(column[index])));
  return day.hours.length >= 23 && perMember.every((values) => values.every((v) => v !== null)) ? (perMember as number[][]) : null;
}
const sum = (values: number[]) => Math.round(values.reduce((total, v) => total + v, 0) * 100) / 100;

export function parseEnsemble(raw: unknown): Ensemble | null {
  const reply = readReply(raw);
  if (!reply) return null;
  const members = VARIABLES.map(({ key, name, unit }) => ({ key, columns: memberColumns(reply, name, unit) }));
  const count = Math.max(...members.map(({ columns }) => columns.length));
  if (count < 2) return null;

  const days = daysOf(reply).map((day) => {
    const ranges = {} as Record<Key, Range | null>;
    for (const { key, columns } of members) {
      const values = columns.length === count ? dayValues(columns, day) : null;
      // Rafales : la plus forte du jour ; précipitations : le cumul du jour.
      ranges[key] = values && range(values.map((member) => (key === "gusts" ? Math.max(...member) : sum(member))));
    }
    return { key: day.key, label: day.label, ...ranges };
  });
  return days.some((day) => day.gusts || day.precipitation) ? { timezone: reply.timezone, members: count, days } : null;
}

/**
 * Neige fraîche : du modèle d'ensemble le plus fin au plus large. `days` : la portée demandée. Un seul modèle par
 * demande, pour lire l'altitude de sa maille. Couverture observée le 28/12/2026 : `docs/sources-et-licences.md`.
 */
export const SNOW_MODELS = [
  { id: "meteoswiss_icon_ch1", name: "ICON-CH1 (MétéoSuisse, maille de 1 km)", days: 2 },
  { id: "meteoswiss_icon_ch2", name: "ICON-CH2 (MétéoSuisse, maille de 2 km)", days: DAYS },
  { id: "icon_d2", name: "ICON-D2 (Deutscher Wetterdienst, maille de 2 km)", days: 2 },
  { id: "icon_eu", name: "ICON-EU (Deutscher Wetterdienst, maille de 6,5 km)", days: DAYS },
] as const;
export type SnowModel = (typeof SNOW_MODELS)[number];

/** `elevation=nan` : pas de descente d'échelle, la réponse porte alors l'altitude moyenne de la maille. */
export function snowUrl(base: string, point: Point, model: SnowModel): string {
  const { lat, lng } = roundPoint(point);
  const url = new URL(`${base}/v1/ensemble`);
  url.search = new URLSearchParams({
    latitude: lat, longitude: lng, hourly: "snowfall", models: model.id, forecast_days: String(model.days),
    elevation: "nan", timeformat: "unixtime", timezone: "auto",
  }).toString();
  return url.toString();
}

/** Cumul de neige par jour entier, en cm ; la clé est la date locale. */
export type Snow = { elevation: number | null; members: number; days: Record<string, Range> };

export function parseSnow(raw: unknown): Snow | null {
  const reply = readReply(raw);
  if (!reply) return null;
  const columns = memberColumns(reply, "snowfall", "cm");
  if (columns.length < 2) return null;
  const days: Snow["days"] = {};
  for (const day of daysOf(reply)) {
    const values = dayValues(columns, day);
    if (values) days[day.key] = range(values.map(sum));
  }
  return Object.keys(days).length ? { elevation: number(reply.data.elevation), members: columns.length, days } : null;
}
