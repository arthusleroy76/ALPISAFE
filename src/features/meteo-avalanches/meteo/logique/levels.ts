/**
 * Prévision à plusieurs altitudes : choix des étages, demande groupée et lecture de la réponse.
 * Sans dépendance à l'interface : la synthèse de la sortie peut l'appeler.
 * Conception, limites observées de la correction d'altitude et coût en appels : `docs/superpowers/specs/2026-12-21-meteo-etages-d-altitude-design.md`.
 */
import type { TrackSegment } from "@/shared/gpx/types";
import { COMPARE_VALUES, COMPARE_MODELS, type CompareValueId, type Comparison, type ModelKey } from "./compare";
import { FORECAST_DAYS, isTimezone, number, record, roundPoint, type Point } from "./forecast";

export type LevelRole = "low" | "mid" | "high" | "ground" | "above";
export type Level = { role: LevelRole; lat: number; lng: number; elevation: number };

/** En dessous de cet écart bas-haut, des étages ne diraient presque rien de plus que le point. */
export const MIN_SPAN = 200;
/** Un étage du milieu trop proche d'un extrême ferait doublon. */
export const MIN_GAP = 50;
export const ABOVE_STEP = 500;

export type TraceLevels = { status: "ok"; levels: Level[] } | { status: "no-elevation" | "flat" };

/** Point bas, point haut et, s'il en reste un à 50 m des deux, le point d'altitude la plus proche de leur milieu. */
export function traceLevels(segments: TrackSegment[]): TraceLevels {
  const points = segments.flatMap((segment) => segment.points).filter((p): p is typeof p & { ele: number } => p.ele !== null && Number.isFinite(p.ele));
  if (points.length === 0) return { status: "no-elevation" };
  let low = points[0];
  let high = points[0];
  for (const p of points) {
    if (p.ele < low.ele) low = p;
    if (p.ele > high.ele) high = p;
  }
  if (high.ele - low.ele < MIN_SPAN) return { status: "flat" };
  const target = (low.ele + high.ele) / 2;
  let mid = points[0];
  for (const p of points) if (Math.abs(p.ele - target) < Math.abs(mid.ele - target)) mid = p;
  const level = (role: LevelRole, p: { lat: number; lon: number; ele: number }): Level => ({ role, lat: p.lat, lng: p.lon, elevation: p.ele });
  const levels = [level("low", low)];
  if (mid.ele - low.ele >= MIN_GAP && high.ele - mid.ele >= MIN_GAP) levels.push(level("mid", mid));
  levels.push(level("high", high));
  return { status: "ok", levels };
}

/** Sans trace : le point à l'altitude du relief renvoyée par la prévision, puis deux étages au-dessus, mêmes coordonnées. */
export function groundLevels(point: Point, elevation: number | null): Level[] | null {
  if (elevation === null) return null;
  return [0, 1, 2].map((step) => ({ role: step === 0 ? "ground" : "above", lat: point.lat, lng: point.lng, elevation: elevation + step * ABOVE_STEP }));
}

export type LevelsPlan = {
  /** Les étages viennent de la trace ou du point choisi. */
  source: "trace" | "point";
  /** Pourquoi la trace n'a pas servi alors qu'elle est chargée. */
  fallback: "no-elevation" | "flat" | null;
  levels: Level[];
} | { source: "none" };

/** Avec une trace chargée, ses étages ; sinon, ou si elle n'en donne pas, le point choisi et deux étages au-dessus. */
export function planLevels(segments: TrackSegment[] | null, point: Point, groundElevation: number | null): LevelsPlan {
  let fallback: "no-elevation" | "flat" | null = null;
  if (segments) {
    const trace = traceLevels(segments);
    if (trace.status === "ok") return { source: "trace", fallback: null, levels: trace.levels };
    fallback = trace.status;
  }
  const levels = groundLevels(point, groundElevation);
  return levels ? { source: "point", fallback, levels } : { source: "none" };
}

/** Dix variables : une onzième ferait compter la demande pour plusieurs appels. */
export const LEVEL_VARIABLES = ["temperature_2m", "wind_speed_10m", "wind_gusts_10m", "precipitation", "snowfall", "freezing_level_height", "snow_depth", "cloud_cover", "weather_code", "cape"] as const;
/** Même assemblage que la prévision du point : le modèle affiché reste le même. */
const SEAMLESS = "dwd_icon_seamless";

export function levelsUrl(base: string, levels: Level[], pastDays = 0): string {
  const rounded = levels.map((level) => roundPoint({ lat: level.lat, lng: level.lng }));
  const url = new URL(`${base}/v1/forecast`);
  url.search = new URLSearchParams({
    latitude: rounded.map((p) => p.lat).join(","), longitude: rounded.map((p) => p.lng).join(","),
    elevation: levels.map((level) => String(Math.round(level.elevation))).join(","),
    hourly: LEVEL_VARIABLES.join(","), models: SEAMLESS, timeformat: "unixtime", timezone: "auto", forecast_days: String(FORECAST_DAYS),
    ...(pastDays > 0 && { past_days: String(pastDays) }),
  }).toString();
  return url.toString();
}

/** `null` : le modèle ne donne pas cette valeur. Rien n'est complété. */
export type LevelHour = {
  temperature: number | null; wind: number | null; gusts: number | null; precipitation: number | null; snowfall: number | null; freezing: number | null;
  /** Neige au sol du modèle, en cm (le service la rend en mètres). */
  snowDepth: number | null;
  /** Couverture nuageuse (%), code météo WMO et CAPE (J/kg) de la maille. */
  cloud?: number | null;
  code?: number | null;
  cape?: number | null;
};
export type LevelForecast = {
  level: Level;
  /** Maille du modèle réellement choisie par le service : elle peut changer avec l'altitude demandée. */
  cell: Point;
  hours: LevelHour[];
};
export type LevelsForecast = { timezone: string; times: number[]; levels: LevelForecast[] };

const FIELDS: Record<(typeof LEVEL_VARIABLES)[number], [keyof LevelHour, string]> = {
  temperature_2m: ["temperature", "°C"], wind_speed_10m: ["wind", "km/h"], wind_gusts_10m: ["gusts", "km/h"],
  precipitation: ["precipitation", "mm"], snowfall: ["snowfall", "cm"], freezing_level_height: ["freezing", "m"], snow_depth: ["snowDepth", "m"],
  cloud_cover: ["cloud", "%"], weather_code: ["code", "wmo code"], cape: ["cape", "J/kg"],
};

/** Mètres du service en centimètres, au dixième : sans bruit de virgule flottante. */
const centimetres = (meters: number | null) => (meters === null ? null : Math.round(meters * 1000) / 10);

/** Un seul lieu revient comme un objet, plusieurs comme une liste dans l'ordre demandé. */
export function parseLevels(raw: unknown, levels: Level[]): LevelsForecast | null {
  const list = Array.isArray(raw) ? raw : [raw];
  if (list.length !== levels.length) return null;
  let timezone: string | null = null;
  let times: number[] | null = null;
  const read: LevelForecast[] = [];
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
    const columns = LEVEL_VARIABLES.map((name) => {
      const [key, unit] = FIELDS[name];
      const values = hourly[name];
      const usable = Array.isArray(values) && values.length === stamps.length && units?.[name] === unit;
      return [key, usable ? (values as unknown[]) : null] as const;
    });
    const hours = stamps.map((_, at) => {
      const hour = {} as LevelHour;
      for (const [key, values] of columns) hour[key] = values ? number(values[at]) : null;
      hour.snowDepth = centimetres(hour.snowDepth);
      return hour;
    });
    read.push({ level: levels[index], cell: { lat, lng }, hours });
  }
  return timezone && times ? { timezone, times, levels: read } : null;
}

/**
 * Seuils d'affichage fixés par AlpiSafe pour dire « les modèles divergent » : pas des seuils météorologiques.
 * Un écart est strictement supérieur à son seuil.
 */
export const SPREAD_THRESHOLDS: Record<CompareValueId, number> = { temperature_2m: 3, wind_gusts_10m: 20, precipitation: 1, snowfall: 1 };

export type Spread = { value: CompareValueId; threshold: number; maxSpread: number | null; hoursOver: number; hoursCompared: number };

/** Écart (plus grand moins plus petit) entre les modèles qui ont une valeur, aux heures données. Aucun modèle n'est nommé ni classé. */
export function modelSpread(comparison: Comparison, times: number[]): Spread[] {
  const indexOf = new Map(comparison.times.map((time, index) => [time, index]));
  return COMPARE_VALUES.map(({ id }) => {
    let maxSpread: number | null = null;
    let hoursOver = 0;
    let hoursCompared = 0;
    for (const time of times) {
      const index = indexOf.get(time);
      if (index === undefined) continue;
      const values = COMPARE_MODELS.map((model) => comparison.series[model.id][id]?.[index]).filter((v): v is number => typeof v === "number");
      if (values.length < 2) continue;
      const spread = Math.max(...values) - Math.min(...values);
      hoursCompared += 1;
      if (spread > SPREAD_THRESHOLDS[id]) hoursOver += 1;
      if (maxSpread === null || spread > maxSpread) maxSpread = spread;
    }
    return { value: id, threshold: SPREAD_THRESHOLDS[id], maxSpread, hoursOver, hoursCompared };
  });
}

export type HourSpread = {
  /** Heures où deux modèles au moins ont une valeur, et le plus petit et plus grand nombre de modèles à ces heures. */
  compared: number; fewest: number; most: number;
  /** L'heure comparée où les modèles s'éloignent le plus ; `count` : les modèles qui y ont une valeur. */
  widest: { low: number; high: number; time: number; count: number; diverge: boolean } | null;
};

const column = <Id extends ModelKey>(comparison: Comparison<Id>, model: Id, value: CompareValueId, times: number[]) => {
  const indexOf = new Map(comparison.times.map((time, index) => [time, index]));
  return times.map((time) => comparison.series[model][value]?.[indexOf.get(time) ?? -1] ?? null);
};

/** Écart heure par heure : pour la température et les rafales, jamais pour un cumul. */
export function hourlySpread<Id extends ModelKey>(comparison: Comparison<Id>, models: readonly Id[], value: CompareValueId, times: number[]): HourSpread {
  const series = models.map((model) => column(comparison, model, value, times));
  const spread: HourSpread = { compared: 0, fewest: 0, most: 0, widest: null };
  times.forEach((time, index) => {
    const values = series.map((entries) => entries[index]).filter((v): v is number => v !== null);
    if (values.length < 2) return;
    spread.fewest = spread.compared ? Math.min(spread.fewest, values.length) : values.length;
    spread.most = Math.max(spread.most, values.length);
    spread.compared += 1;
    const low = Math.min(...values);
    const high = Math.max(...values);
    if (!spread.widest || high - low > spread.widest.high - spread.widest.low) {
      spread.widest = { low, high, time, count: values.length, diverge: high - low > SPREAD_THRESHOLDS[value] };
    }
  });
  return spread;
}

export type TotalSpread = { hours: number; models: number; low: number; high: number };

/**
 * Cumul de précipitations ou de neige par modèle, sur les mêmes heures pour tous : les modèles qui couvrent toute
 * la journée s'ils sont au moins deux, sinon tous ceux qui ont une valeur, sur leurs seules heures communes.
 */
export function cumulSpread<Id extends ModelKey>(comparison: Comparison<Id>, models: readonly Id[], value: CompareValueId, times: number[]): TotalSpread | null {
  const series = models.map((model) => column(comparison, model, value, times));
  const full = series.filter((entries) => entries.every((v) => v !== null));
  const chosen = full.length >= 2 ? full : series.filter((entries) => entries.some((v) => v !== null));
  if (chosen.length < 2) return null;
  const common = times.map((_, index) => index).filter((index) => chosen.every((entries) => entries[index] !== null));
  if (!common.length) return null;
  const totals = chosen.map((entries) => Math.round(common.reduce((sum, index) => sum + entries[index]!, 0) * 100) / 100);
  return { hours: common.length, models: chosen.length, low: Math.min(...totals), high: Math.max(...totals) };
}
