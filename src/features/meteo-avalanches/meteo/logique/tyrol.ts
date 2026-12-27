/**
 * Stations de mesure du Lawinenwarndienst Tirol, lues dans le fichier « Wetterstationsdaten Tirol » du Land.
 * Unités d'après la fiche data.gv.at : air en °C, vent et rafales en km/h, direction en degrés, neige en cm.
 * Conditions et choix : `docs/superpowers/specs/2026-12-27-stations-tyrol-design.md`.
 */
import { number, record, type Point } from "./forecast";
import { distanceKm, SNOW_EXPIRED_SECONDS, SNOW_FAR_KM, SNOW_MAX_KM, SNOW_OLD_SECONDS, SNOW_WIND_STATIONS_SHOWN } from "./snow";

/** Les stations des autres exploitants du fichier ne sont jamais reprises. */
const OPERATOR = "LWD Tirol";
export const TYROL_SNOW_STATIONS_SHOWN = 2;

export type TyrolValues = {
  /** Hauteur de neige, cm. */
  depth: number | null;
  /** Différence de hauteur sur 24 h, cm. */
  depthChange24: number | null;
  /** Neige fraîche sur 24 h et 72 h, cm : calculée par le service, pas mesurée. */
  fresh24: number | null;
  fresh72: number | null;
  air: number | null;
  windKmh: number | null;
  gustKmh: number | null;
  windFrom: number | null;
};
export type TyrolStation = TyrolValues & { id: string; name: string; lat: number; lng: number; elevation: number; measuredAt: number };

const tenth = (value: unknown) => {
  const read = number(value);
  return read === null ? null : Math.round(read * 10) / 10;
};
/** Une hauteur négative est un bruit de capteur ou de calcul : elle ne s'affiche pas. */
const snow = (value: unknown) => {
  const read = tenth(value);
  return read === null || read < 0 ? null : read;
};

export function parseTyrolStations(raw: unknown): TyrolStation[] | null {
  const features = record(raw)?.features;
  if (!Array.isArray(features)) return null;
  const stations: TyrolStation[] = [];
  for (const entry of features) {
    const feature = record(entry);
    const properties = record(feature?.properties);
    const coordinates = record(feature?.geometry)?.coordinates;
    if (!properties || properties.operator !== OPERATOR || !Array.isArray(coordinates)) continue;
    const [lng, lat, elevation] = coordinates.map(number);
    const stamp = typeof properties.date === "string" ? Date.parse(properties.date) : NaN;
    const { name } = properties;
    if (typeof name !== "string" || lat == null || lng == null || elevation == null || !Number.isFinite(stamp)) continue;
    stations.push({
      id: typeof feature?.id === "string" ? feature.id : `${lat},${lng}`,
      name, lat, lng, elevation, measuredAt: stamp / 1000,
      depth: snow(properties.HS), depthChange24: tenth(properties.HSD24),
      fresh24: snow(properties.N24), fresh72: snow(properties.N72),
      air: tenth(properties.LT), windKmh: tenth(properties.WG), gustKmh: tenth(properties.WG_BOE), windFrom: tenth(properties.WR),
    });
  }
  return stations;
}

export type NearTyrolStation = { station: TyrolStation; km: number };

const hasSnow = ({ depth, depthChange24, fresh24, fresh72 }: TyrolValues) => [depth, depthChange24, fresh24, fresh72].some((value) => value !== null);

/** Comme pour le SLF : les stations qui mesurent la neige d'un côté, celles de vent de l'autre, les plus proches d'abord. */
export function nearestTyrolStations(stations: TyrolStation[], point: Point) {
  const near = stations
    .map((station) => ({ station, km: distanceKm(point, station) }))
    .filter((entry) => entry.km <= SNOW_MAX_KM)
    .sort((a, b) => a.km - b.km);
  return {
    snow: near.filter(({ station }) => hasSnow(station)).slice(0, TYROL_SNOW_STATIONS_SHOWN),
    wind: near.filter(({ station }) => !hasSnow(station) && (station.windKmh !== null || station.gustKmh !== null)).slice(0, SNOW_WIND_STATIONS_SHOWN),
  };
}

export type TyrolNote = "far" | "old" | "expired";
export type TyrolStationView = {
  id: string; name: string; km: number; elevation: number; measuredAt: number; ageSeconds: number;
  /** `null` : mesure de plus de 48 h, aucune valeur montrée. */
  values: TyrolValues | null;
  notes: TyrolNote[];
};

export function describeTyrolStation({ station, km }: NearTyrolStation, nowMs: number): TyrolStationView {
  const { id, name, elevation, measuredAt, depth, depthChange24, fresh24, fresh72, air, windKmh, gustKmh, windFrom } = station;
  const ageSeconds = Math.max(0, Math.round(nowMs / 1000 - measuredAt));
  const expired = ageSeconds > SNOW_EXPIRED_SECONDS;
  const notes: TyrolNote[] = [];
  if (km > SNOW_FAR_KM) notes.push("far");
  if (expired) notes.push("expired");
  else if (ageSeconds > SNOW_OLD_SECONDS) notes.push("old");
  return {
    id, name, km, elevation, measuredAt, ageSeconds, notes,
    values: expired ? null : { depth, depthChange24, fresh24, fresh72, air, windKmh, gustKmh, windFrom },
  };
}
