/**
 * Forme commune des stations automatiques d'Autriche et d'Italie du Nord, et les mêmes règles de distance et
 * d'ancienneté que les autres mesures. Conception : `docs/superpowers/specs/2026-12-27-stations-autriche-italie-design.md`.
 */
import type { Point } from "./forecast";
import { distanceKm, KMH_PER_MS, SNOW_EXPIRED_SECONDS, SNOW_FAR_KM, SNOW_MAX_KM, SNOW_OLD_SECONDS, SNOW_WIND_STATIONS_SHOWN } from "./snow";

export const ALPINE_SNOW_STATIONS_SHOWN = 2;
/** Écart toléré entre les capteurs d'une même station : au-delà, la valeur n'est pas reprise. */
const SAME_READING_SECONDS = 3600;

type Measures = {
  /** Hauteur de neige, cm. */
  depth: number | null;
  air: number | null;
  windKmh: number | null;
  gustKmh: number | null;
  windFrom: number | null;
};
export type Field = keyof Measures;
export type AlpineValues = Measures & {
  /** Heure des seules valeurs plus anciennes que la mesure la plus récente de la station. */
  times?: Partial<Record<Field, number>>;
  /** Le dernier relevé de neige est négatif : la hauteur est « non fournie », jamais zéro. */
  noDepth?: boolean;
};
export type AlpineStation = AlpineValues & { id: string; name: string; lat: number; lng: number; elevation: number; measuredAt: number };
/** La hauteur de neige s'y donne brute, négative comprise. */
export type Sample = { at: number; field: Field; value: number | null };

export const tenth = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);
export const fromMs = (value: number | null) => (value === null ? null : tenth(value * KMH_PER_MS));
/**
 * La dernière valeur de chaque grandeur, à une heure au plus de la mesure la plus récente de la station. Un dernier
 * relevé de neige négatif ne se remplace par aucun relevé antérieur. `null` : rien de lu.
 */
export function latestValues(samples: Sample[]): (AlpineValues & { measuredAt: number }) | null {
  const read = samples.filter((sample) => sample.value !== null).sort((a, b) => b.at - a.at);
  if (read.length === 0) return null;
  const measuredAt = read[0].at;
  const times: Partial<Record<Field, number>> = {};
  let noDepth = false;
  const latest = (field: Field) => {
    const sample = read.find((entry) => entry.field === field);
    if (!sample) return null;
    if (field === "depth" && sample.value! < 0) {
      noDepth = true;
      return null;
    }
    if (measuredAt - sample.at > SAME_READING_SECONDS) return null;
    if (sample.at < measuredAt) times[field] = sample.at;
    return tenth(sample.value);
  };
  const values = { depth: latest("depth"), air: latest("air"), windKmh: latest("windKmh"), gustKmh: latest("gustKmh"), windFrom: latest("windFrom") };
  return { measuredAt, ...values, ...(Object.keys(times).length ? { times } : {}), ...(noDepth ? { noDepth } : {}) };
}

/** Les stations muettes depuis plus de 48 h passent après les autres, puis les plus proches d'abord. */
export function byFreshnessThenDistance(nowMs: number) {
  const expired = (measuredAt: number) => Number(nowMs / 1000 - measuredAt > SNOW_EXPIRED_SECONDS);
  return (a: { station: { measuredAt: number }; km: number }, b: { station: { measuredAt: number }; km: number }) =>
    expired(a.station.measuredAt) - expired(b.station.measuredAt) || a.km - b.km;
}

export type NearAlpineStation = { station: AlpineStation; km: number };

/** Les stations qui mesurent la neige d'un côté, celles qui ne donnent que le vent de l'autre. */
export function nearestAlpineStations(stations: AlpineStation[], point: Point, nowMs: number) {
  const near = stations
    .map((station) => ({ station, km: distanceKm(point, station) }))
    .filter((entry) => entry.km <= SNOW_MAX_KM)
    .sort(byFreshnessThenDistance(nowMs));
  return {
    snow: near.filter(({ station }) => station.depth !== null).slice(0, ALPINE_SNOW_STATIONS_SHOWN),
    wind: near.filter(({ station }) => station.depth === null && (station.windKmh !== null || station.gustKmh !== null)).slice(0, SNOW_WIND_STATIONS_SHOWN),
  };
}

export type AlpineNote = "far" | "old" | "expired" | "yesterday" | "day-before";
export type AlpineStationView = {
  id: string; name: string; km: number; elevation: number; measuredAt: number; ageSeconds: number;
  /** `null` : mesure de plus de 48 h, aucune valeur montrée. */
  values: AlpineValues | null;
  notes: AlpineNote[];
};

/** Les relevés quotidiens du Piémont se comptent en jours du calendrier italien. */
export const DAILY_TIMEZONE = "Europe/Rome";
const italianDay = new Intl.DateTimeFormat("en-CA", { timeZone: DAILY_TIMEZONE });
const daysBefore = (measuredAt: number, nowMs: number) =>
  Math.round((Date.parse(italianDay.format(nowMs)) - Date.parse(italianDay.format(measuredAt * 1000))) / 86_400_000);

/** `daily` : relevé quotidien, daté par jour et jamais signalé « ancien ». */
export function describeAlpineStation({ station, km }: NearAlpineStation, nowMs: number, daily = false): AlpineStationView {
  const { id, name, elevation, measuredAt, depth, air, windKmh, gustKmh, windFrom, times, noDepth } = station;
  const ageSeconds = Math.max(0, Math.round(nowMs / 1000 - measuredAt));
  const expired = ageSeconds > SNOW_EXPIRED_SECONDS;
  const notes: AlpineNote[] = [];
  if (km > SNOW_FAR_KM) notes.push("far");
  if (expired) notes.push("expired");
  else if (daily) {
    const days = daysBefore(measuredAt, nowMs);
    if (days >= 1) notes.push(days === 1 ? "yesterday" : "day-before");
  } else if (ageSeconds > SNOW_OLD_SECONDS) notes.push("old");
  return { id, name, km, elevation, measuredAt, ageSeconds, notes, values: expired ? null : { depth, air, windKmh, gustKmh, windFrom, times, noDepth } };
}
