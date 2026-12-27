/**
 * Prévision Open-Meteo d'un point : demande et lecture de la réponse.
 * Conditions, quotas, modèles et attribution : `docs/sources-et-licences.md`.
 */
export type Point = { lat: number; lng: number };

/** Dix variables et deux semaines au plus : au-delà, une demande compte pour plusieurs appels. */
export const WEATHER_VARIABLES = [
  "temperature_2m", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "precipitation", "snowfall",
  "cloud_cover", "freezing_level_height", "weather_code",
] as const;
export const FORECAST_DAYS = 7;

/** Assemblage des modèles du Deutscher Wetterdienst : le seul choisi ici, pour savoir ce qui est affiché. */
const SEAMLESS = "dwd_icon_seamless";
/**
 * Maille et portée publiées par Open-Meteo (page « DWD ICON », lue le 30/11/2026). Identifiants des grilles
 * natives, en service depuis ce jour : l'heure des calculs des anciennes grilles n'est plus mise à jour.
 */
export const MODELS = [
  { id: "dwd_icon_d2_ruc_native", name: "ICON-D2 RUC", mesh: "2,1 km", reach: "jusqu’à 27 heures" },
  { id: "dwd_icon_d2_native", name: "ICON-D2", mesh: "2,1 km", reach: "jusqu’à 2 jours" },
  { id: "dwd_icon_eu_native", name: "ICON-EU", mesh: "6,5 km", reach: "jusqu’à 5 jours" },
  { id: "dwd_icon_global_native", name: "ICON mondial", mesh: "13 km", reach: "jusqu’à 7 jours et demi" },
] as const;
export type ModelId = (typeof MODELS)[number]["id"];

/** ICON-D2 et ICON-EU sont recalculés toutes les trois heures : au-delà, la prévision affichée est signalée à redemander. */
export const STALE_AFTER_MS = 3 * 3_600_000;

/** Environ 11 m : l'altitude retenue par le service dépend du point exact. */
export function roundPoint({ lat, lng }: Point) {
  const write = (value: number) => (Math.round(value * 10_000) / 10_000 + 0).toFixed(4);
  return { lat: write(lat), lng: write(lng) };
}

export function forecastUrl(base: string, point: Point): string {
  const { lat, lng } = roundPoint(point);
  const url = new URL(`${base}/v1/forecast`);
  url.search = new URLSearchParams({
    latitude: lat, longitude: lng, hourly: WEATHER_VARIABLES.join(","), models: SEAMLESS,
    timeformat: "unixtime", timezone: "auto", forecast_days: String(FORECAST_DAYS),
  }).toString();
  return url.toString();
}

/** Heure des calculs d'un modèle. Aucune coordonnée, et hors quota. */
export const metaUrl = (base: string, model: ModelId) => `${base}/data/${model}/static/meta.json`;

/** `null` : le modèle ne donne pas cette valeur. Rien n'est complété. */
export type Hour = {
  time: number;
  temperature: number | null;
  wind: number | null;
  gusts: number | null;
  direction: number | null;
  precipitation: number | null;
  snowfall: number | null;
  cloud: number | null;
  freezing: number | null;
  code: number | null;
};
export type Forecast = { cell: Point; elevation: number | null; timezone: string; hours: Hour[] };
export type Run = { initialised: number; available: number };

type Variable = (typeof WEATHER_VARIABLES)[number];
/** Chaque variable avec l'unité attendue : une autre unité ne s'affiche pas sous la mauvaise étiquette. */
const FIELDS: Record<Variable, [Exclude<keyof Hour, "time">, string]> = {
  temperature_2m: ["temperature", "°C"], wind_speed_10m: ["wind", "km/h"], wind_gusts_10m: ["gusts", "km/h"], wind_direction_10m: ["direction", "°"],
  precipitation: ["precipitation", "mm"], snowfall: ["snowfall", "cm"], cloud_cover: ["cloud", "%"], freezing_level_height: ["freezing", "m"],
  weather_code: ["code", "wmo code"],
};

export const record = (value: unknown): Record<string, unknown> | null => (value && typeof value === "object" ? (value as Record<string, unknown>) : null);
export const number = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

export function isTimezone(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    new Intl.DateTimeFormat("fr-FR", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function parseForecast(raw: unknown): Forecast | null {
  const data = record(raw);
  const hourly = record(data?.hourly);
  const units = record(data?.hourly_units);
  const times = hourly?.time;
  if (!data || !hourly || !isTimezone(data.timezone) || !Array.isArray(times) || !times.length || !times.every((t) => number(t) !== null)) return null;
  const lat = number(data.latitude);
  const lng = number(data.longitude);
  if (lat === null || lng === null) return null;

  const columns = WEATHER_VARIABLES.map((name) => {
    const [key, unit] = FIELDS[name];
    const values = hourly[name];
    // Absente, d'une autre longueur ou dans une autre unité : la colonne reste vide.
    const usable = Array.isArray(values) && values.length === times.length && units?.[name] === unit;
    return [key, usable ? (values as unknown[]) : null] as const;
  });
  const hours = (times as number[]).map((time, index) => {
    const hour = { time } as Hour;
    for (const [key, values] of columns) hour[key] = values ? number(values[index]) : null;
    return hour;
  });
  const empty = (hour: Hour) => columns.every(([key]) => hour[key] === null);
  while (hours.length && empty(hours[hours.length - 1])) hours.pop();
  if (!hours.length) return null;
  return { cell: { lat, lng }, elevation: number(data.elevation), timezone: data.timezone, hours };
}

export function parseRun(raw: unknown): Run | null {
  const data = record(raw);
  const initialised = number(data?.last_run_initialisation_time);
  const available = number(data?.last_run_availability_time);
  return initialised === null || available === null ? null : { initialised, available };
}

/** À partir de l'heure en cours. */
export const upcoming = (hours: Hour[], now: number) => hours.filter((hour) => hour.time * 1000 > now - 3_600_000);

function parts(time: number, timeZone: string) {
  const format = new Intl.DateTimeFormat("fr-FR", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return Object.fromEntries(format.formatToParts(time * 1000).map((p) => [p.type, p.value])) as Record<"year" | "month" | "day" | "hour" | "minute", string>;
}

export const formatHour = (time: number, timeZone: string) => `${parts(time, timeZone).hour} h`;

export function formatClock(time: number, timeZone: string) {
  const p = parts(time, timeZone);
  return `${p.hour} h ${p.minute}`;
}

export function formatMoment(time: number, timeZone: string) {
  const p = parts(time, timeZone);
  return `${p.day}/${p.month} à ${p.hour} h ${p.minute}`;
}

export type Day<T extends { time: number } = Hour> = { key: string; label: string; hours: T[] };

/** Les jours à l'heure du point demandé, pas à celle de l'appareil. */
export function groupByDay<T extends { time: number } = Hour>(hours: T[], timeZone: string): Day<T>[] {
  const label = new Intl.DateTimeFormat("fr-FR", { timeZone, weekday: "long", day: "numeric", month: "long" });
  const days: Day<T>[] = [];
  for (const hour of hours) {
    const p = parts(hour.time, timeZone);
    const key = `${p.year}-${p.month}-${p.day}`;
    if (days.at(-1)?.key !== key) days.push({ key, label: label.format(hour.time * 1000).replace(/ 1 (?=\D)/, " 1er "), hours: [] });
    days.at(-1)!.hours.push(hour);
  }
  return days;
}

const ROSE = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];

/** Direction d'où vient le vent. */
export const compass = (degrees: number | null) => (degrees === null ? null : ROSE[Math.round(degrees / 22.5) % 16]);

/** Codes météo WMO décrits par la documentation d'Open-Meteo. */
const CODES: Record<number, string> = {
  0: "Ciel clair", 1: "Plutôt clair", 2: "Partiellement nuageux", 3: "Couvert", 45: "Brouillard", 48: "Brouillard givrant",
  51: "Bruine faible", 53: "Bruine modérée", 55: "Bruine dense", 56: "Bruine verglaçante faible", 57: "Bruine verglaçante dense",
  61: "Pluie faible", 63: "Pluie modérée", 65: "Pluie forte", 66: "Pluie verglaçante faible", 67: "Pluie verglaçante forte",
  71: "Neige faible", 73: "Neige modérée", 75: "Neige forte", 77: "Neige en grains",
  80: "Averses faibles", 81: "Averses modérées", 82: "Averses violentes", 85: "Averses de neige faibles", 86: "Averses de neige fortes",
  95: "Orage", 96: "Orage avec grêle faible", 97: "Orage fort", 99: "Orage avec grêle forte",
};

export const weatherLabel = (code: number | null) => (code === null ? null : (CODES[code] ?? `Code ${code} non décrit`));

export const isStale = (askedAt: number, now: number) => now - askedAt > STALE_AFTER_MS;

/** « n. f. » : non fourni. Valeurs arrondies à l'affichage seulement, avec le vrai signe moins. */
const MISSING = "n. f.";

export function formatWhole(value: number | null) {
  // `+ 0` : un arrondi à « −0 » s'écrit « 0 ».
  return value === null ? MISSING : (Math.round(value) + 0).toLocaleString("fr-FR").replace("-", "−");
}

/** Un cumul trop petit pour un dixième reste distinct d'un zéro. */
export function formatAmount(value: number | null, unit: "mm" | "cm") {
  if (value === null) return MISSING;
  if (value === 0) return `0 ${unit}`;
  if (value < 0.05) return `< 0,1 ${unit}`;
  return `${value.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${unit}`;
}
