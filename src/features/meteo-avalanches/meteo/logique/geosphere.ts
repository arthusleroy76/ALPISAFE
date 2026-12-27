/**
 * Stations TAWES de GeoSphere Austria, jeu `tawes-v1-10min` : air (TL, °C), vent moyen sur 10 minutes (FF, m/s),
 * rafale (FFX, m/s), direction (DD, degrés), hauteur de neige (SCHNEE, cm).
 */
import { fromMs, latestValues, tenth, type AlpineStation, type Sample } from "./alpine-stations";
import { number, record } from "./forecast";

/** `latestValues` juge la hauteur de neige, négative comprise. */
const raw = (value: number | null) => value;
const MIN_ELEVATION = 800;
const ALPINE_STATES = new Set(["Vorarlberg", "Tirol", "Salzburg", "Kärnten"]);
const FIELDS = [
  ["TL", "air", tenth], ["FF", "windKmh", fromMs], ["FFX", "gustKmh", fromMs], ["DD", "windFrom", tenth], ["SCHNEE", "depth", raw],
] as const;
export const GEOSPHERE_PARAMETERS = FIELDS.map(([parameter]) => parameter).join(",");

export type GeosphereSite = { id: string; name: string; lat: number; lng: number; elevation: number };

/** Stations actives de montagne : 800 m et plus, ou dans un des quatre Länder les plus alpins. */
export function parseGeosphereDirectory(raw: unknown): GeosphereSite[] | null {
  const stations = record(raw)?.stations;
  if (!Array.isArray(stations)) return null;
  return stations.flatMap((entry) => {
    const row = record(entry);
    const lat = number(row?.lat);
    const lng = number(row?.lon);
    const elevation = number(row?.altitude);
    if (!row || row.is_active !== true || typeof row.id !== "string" || typeof row.name !== "string" || lat === null || lng === null || elevation === null) return [];
    if (elevation < MIN_ELEVATION && !ALPINE_STATES.has(String(row.state))) return [];
    return [{ id: row.id, name: row.name, lat, lng, elevation }];
  });
}

export function parseGeosphereStations(raw: unknown, directory: GeosphereSite[]): AlpineStation[] | null {
  const body = record(raw);
  const times = body?.timestamps;
  const features = body?.features;
  if (!Array.isArray(times) || !Array.isArray(features)) return null;
  const at = times.map((time) => (typeof time === "string" ? Date.parse(time) / 1000 : NaN));
  const sites = new Map(directory.map((site) => [site.id, site]));
  return features.flatMap((entry) => {
    const properties = record(record(entry)?.properties);
    const parameters = record(properties?.parameters);
    const site = sites.get(String(properties?.station));
    if (!parameters || !site) return [];
    const samples: Sample[] = FIELDS.flatMap(([parameter, field, convert]) => {
      const data = record(parameters[parameter])?.data;
      return Array.isArray(data)
        ? data.flatMap((value, index) => (Number.isFinite(at[index]) ? [{ at: at[index], field, value: convert(number(value)) }] : []))
        : [];
    });
    const values = latestValues(samples);
    return values ? [{ ...site, ...values }] : [];
  });
}
