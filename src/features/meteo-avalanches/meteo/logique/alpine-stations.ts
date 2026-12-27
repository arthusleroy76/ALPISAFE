/**
 * Forme commune des stations automatiques d'Autriche et d'Italie du Nord, et les mêmes règles de distance et
 * d'ancienneté que les autres mesures. Conception : `docs/superpowers/specs/2026-12-27-stations-autriche-italie-design.md`.
 */
import type { Point } from "./forecast";
import { distanceKm, KMH_PER_MS, SNOW_EXPIRED_SECONDS, SNOW_FAR_KM, SNOW_MAX_KM, SNOW_OLD_SECONDS, SNOW_WIND_STATIONS_SHOWN } from "./snow";

export const ALPINE_SNOW_STATIONS_SHOWN = 2;
/** Écart toléré entre les capteurs d'une même station : au-delà, la valeur n'est pas reprise. */
const SAME_READING_SECONDS = 3600;

export type AlpineValues = {
  /** Hauteur de neige, cm. */
  depth: number | null;
  air: number | null;
  windKmh: number | null;
  gustKmh: number | null;
  windFrom: number | null;
};
export type AlpineStation = AlpineValues & { id: string; name: string; lat: number; lng: number; elevation: number; measuredAt: number };
export type Sample = { at: number; field: keyof AlpineValues; value: number | null };

export const tenth = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);
export const fromMs = (value: number | null) => (value === null ? null : tenth(value * KMH_PER_MS));
/** Une hauteur négative n'est pas une mesure : elle ne s'affiche pas. */
export const snowDepth = (value: number | null) => (value === null || value < 0 ? null : tenth(value));

/** La dernière valeur de chaque grandeur, datée de la mesure la plus récente de la station. `null` : rien de lu. */
export function latestValues(samples: Sample[]): (AlpineValues & { measuredAt: number }) | null {
  const read = samples.filter((sample) => sample.value !== null);
  if (read.length === 0) return null;
  const measuredAt = Math.max(...read.map((sample) => sample.at));
  const latest = (field: keyof AlpineValues) =>
    read.filter((sample) => sample.field === field && measuredAt - sample.at <= SAME_READING_SECONDS)
      .sort((a, b) => b.at - a.at)[0]?.value ?? null;
  return { measuredAt, depth: latest("depth"), air: latest("air"), windKmh: latest("windKmh"), gustKmh: latest("gustKmh"), windFrom: latest("windFrom") };
}

export type NearAlpineStation = { station: AlpineStation; km: number };

/** Les stations qui mesurent la neige d'un côté, celles qui ne donnent que le vent de l'autre, les plus proches d'abord. */
export function nearestAlpineStations(stations: AlpineStation[], point: Point) {
  const near = stations
    .map((station) => ({ station, km: distanceKm(point, station) }))
    .filter((entry) => entry.km <= SNOW_MAX_KM)
    .sort((a, b) => a.km - b.km);
  return {
    snow: near.filter(({ station }) => station.depth !== null).slice(0, ALPINE_SNOW_STATIONS_SHOWN),
    wind: near.filter(({ station }) => station.depth === null && (station.windKmh !== null || station.gustKmh !== null)).slice(0, SNOW_WIND_STATIONS_SHOWN),
  };
}

export type AlpineNote = "far" | "old" | "expired";
export type AlpineStationView = {
  id: string; name: string; km: number; elevation: number; measuredAt: number; ageSeconds: number;
  /** `null` : mesure de plus de 48 h, aucune valeur montrée. */
  values: AlpineValues | null;
  notes: AlpineNote[];
};

/** `daily` : relevé quotidien, jamais signalé « ancien » au bout de quelques heures. */
export function describeAlpineStation({ station, km }: NearAlpineStation, nowMs: number, daily = false): AlpineStationView {
  const { id, name, elevation, measuredAt, depth, air, windKmh, gustKmh, windFrom } = station;
  const ageSeconds = Math.max(0, Math.round(nowMs / 1000 - measuredAt));
  const expired = ageSeconds > SNOW_EXPIRED_SECONDS;
  const notes: AlpineNote[] = [];
  if (km > SNOW_FAR_KM) notes.push("far");
  if (expired) notes.push("expired");
  else if (!daily && ageSeconds > SNOW_OLD_SECONDS) notes.push("old");
  return { id, name, km, elevation, measuredAt, ageSeconds, notes, values: expired ? null : { depth, air, windKmh, gustKmh, windFrom } };
}
