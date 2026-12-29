/**
 * Nuages par couche, pluie ou neige, soleil, orage et vent en altitude libre d'un point : demande et lecture.
 * Définitions et couverture observée : `docs/sources-et-licences.md`, section Open-Meteo.
 */
import type { TrackSegment } from "@/shared/gpx/types";
import { FORECAST_DAYS, isTimezone, number, record, roundPoint, type Point } from "./forecast";

const COMMON = ["cloud_cover_low", "cloud_cover_mid", "cloud_cover_high", "sunshine_duration", "cape"] as const;
const RAIN_SNOW = ["precipitation_probability", "snowfall_height"] as const;

/**
 * Ce que chaque modèle donne, vu dans de vraies réponses le 24/12/2026 et, pour les niveaux de pression, le 28/12.
 * Un seul modèle par demande : ses valeurs ne se mêlent pas à celles d'un autre. Le ciel et le vent partent en deux
 * demandes : au-delà de dix variables, une demande compte pour plusieurs appels.
 */
export const ALOFT_MODELS = [
  { id: "dwd_icon_seamless", variables: [...COMMON, ...RAIN_SNOW], levels: true },
  { id: "meteofrance_seamless", variables: [...COMMON], levels: true },
  { id: "meteoswiss_icon_seamless", variables: [...COMMON, ...RAIN_SNOW], levels: false },
] as const;
export type AloftModelId = (typeof ALOFT_MODELS)[number]["id"];
type SkyVariable = (typeof ALOFT_MODELS)[number]["variables"][number];

export type PressureLevel = 850 | 700 | 600 | 500;
export type Levels = readonly [PressureLevel, PressureLevel, PressureLevel] | null;

/** Sous cette altitude, le vent d'altitude n'ajoute rien au vent près du sol. */
export const LOWEST_TOP = 1500;

/**
 * Trois niveaux pour en garder deux à chaque heure : leur hauteur bouge de quelques centaines de mètres autour de
 * 1 500 m (850 hPa), 3 000 m (700), 4 200 m (600) et 5 600 m (500). Neuf variables au plus : un seul appel.
 */
export function windLevels(top: number | null): Levels {
  if (top === null || top < LOWEST_TOP) return null;
  return top <= 3600 ? [850, 700, 600] : [700, 600, 500];
}

export function highestElevation(segments: TrackSegment[] | null): number | null {
  let highest: number | null = null;
  for (const { points } of segments ?? []) {
    for (const { ele } of points) if (ele !== null && Number.isFinite(ele) && (highest === null || ele > highest)) highest = ele;
  }
  return highest;
}

const windVariables = (level: PressureLevel) => [`wind_speed_${level}hPa`, `wind_direction_${level}hPa`, `geopotential_height_${level}hPa`];
const modelInfo = (model: AloftModelId) => ALOFT_MODELS.find(({ id }) => id === model)!;

/** Le ciel d'abord ; le vent aux niveaux de pression ensuite, seulement si le modèle les sert. */
export function aloftUrls(base: string, point: Point, model: AloftModelId, levels: Levels): string[] {
  const { lat, lng } = roundPoint(point);
  const { variables, levels: serves } = modelInfo(model);
  const groups: (readonly string[])[] = serves && levels ? [variables, levels.flatMap(windVariables)] : [variables];
  return groups.map((group, index) => {
    const url = new URL(`${base}/v1/forecast`);
    url.search = new URLSearchParams({
      latitude: lat, longitude: lng, hourly: group.join(","), models: model,
      timeformat: "unixtime", timezone: "auto", forecast_days: String(FORECAST_DAYS),
      // Vent seul : sans descente d'échelle, la réponse porte l'altitude du relief de la maille.
      ...(index === 1 && { elevation: "nan" }),
    }).toString();
    return url.toString();
  });
}

/** `height` : altitude réelle, au-dessus de la mer, de la surface de pression à cette heure. */
export type LevelWind = { level: PressureLevel; speed: number | null; direction: number | null; height: number | null };

/** Le niveau juste sous le point haut et le niveau juste au-dessus, à cette heure, sans interpolation. */
export function aroundTop(winds: LevelWind[], top: number, mesh: number | null): LevelWind[] {
  const usable = winds
    .filter((wind): wind is LevelWind & { height: number } => wind.height !== null && (mesh === null || wind.height >= mesh))
    .sort((a, b) => a.height - b.height);
  const above = usable.findIndex(({ height }) => height > top);
  return above === -1 ? usable.slice(-1) : usable.slice(Math.max(above - 1, 0), above + 1);
}

/** Des niveaux sont servis, mais tous sous le relief moyen de la maille : la case vide doit le dire. */
export function allUnderMesh(winds: LevelWind[], mesh: number | null): boolean {
  const heights = winds.flatMap(({ height }) => (height === null ? [] : [height]));
  return mesh !== null && heights.length > 0 && heights.every((height) => height < mesh);
}

/** `null` : le modèle ne donne pas cette valeur. Rien n'est complété. */
export type AloftHour = {
  cloudLow: number | null; cloudMid: number | null; cloudHigh: number | null;
  /** Secondes de soleil de l'heure précédente. */
  sunshine: number | null;
  probability: number | null; snowLine: number | null; cape: number | null;
  /** Vide quand le modèle ne sert pas les niveaux de pression. */
  winds: LevelWind[];
};
/** `mesh` : altitude moyenne de la maille du vent ; `null` sans demande de vent. */
export type AloftForecast = { timezone: string; times: number[]; mesh: number | null; hours: AloftHour[] };

const FIELDS: Record<SkyVariable, [Exclude<keyof AloftHour, "winds">, string]> = {
  cloud_cover_low: ["cloudLow", "%"], cloud_cover_mid: ["cloudMid", "%"], cloud_cover_high: ["cloudHigh", "%"],
  sunshine_duration: ["sunshine", "s"], precipitation_probability: ["probability", "%"], snowfall_height: ["snowLine", "m"], cape: ["cape", "J/kg"],
};

/** Les valeurs d'une colonne, heure par heure ; `null` partout si elle manque, est tronquée ou change d'unité. */
function column(raw: unknown, times: number[], name: string, unit: string): (number | null)[] {
  const data = record(raw);
  const values = record(data?.hourly)?.[name];
  const usable = Array.isArray(values) && values.length === times.length && record(data?.hourly_units)?.[name] === unit;
  return times.map((_, index) => (usable ? number((values as unknown[])[index]) : null));
}

/** `wind` : la seconde réponse, ou `null` quand le modèle ne sert pas les niveaux de pression. */
export function parseAloft(sky: unknown, wind: unknown, levels: Levels): AloftForecast | null {
  const data = record(sky);
  const times = record(data?.hourly)?.time;
  if (!data || !isTimezone(data.timezone) || !Array.isArray(times) || !times.length || !times.every((t) => number(t) !== null)) return null;
  const stamps = times as number[];
  const columns = Object.entries(FIELDS).map(([name, [key, unit]]) => [key, column(sky, stamps, name, unit)] as const);
  const winds = ((wind === null ? null : levels) ?? []).map((level) => {
    const [speed, direction, height] = windVariables(level);
    return { level, speed: column(wind, stamps, speed, "km/h"), direction: column(wind, stamps, direction, "°"), height: column(wind, stamps, height, "m") };
  });
  const hours = stamps.map((_, index) => {
    const hour = {} as AloftHour;
    for (const [key, values] of columns) hour[key] = values[index];
    hour.winds = winds.map(({ level, speed, direction, height }) => ({ level, speed: speed[index], direction: direction[index], height: height[index] }));
    return hour;
  });
  const empty = columns.every(([, values]) => values.every((value) => value === null))
    && winds.every(({ speed }) => speed.every((value) => value === null));
  return empty ? null : { timezone: data.timezone, times: stamps, mesh: number(record(wind)?.elevation), hours };
}
