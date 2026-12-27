/**
 * Stations de la Province de Bolzano (`/meteo/v1/stations` et `/sensors`) : hauteur de neige (HS, cm), air (LT, °C),
 * vent (WG, m/s), rafale (WG.BOE, m/s), direction (WR, degrés). Les heures portent la mention CET ou CEST.
 */
import { fromMs, latestValues, tenth, type AlpineStation, type Sample } from "./alpine-stations";
import { number, record } from "./forecast";

/** `latestValues` juge la hauteur de neige, négative comprise. */
const raw = (value: number | null) => value;
const SENSORS = { HS: ["depth", raw], LT: ["air", tenth], WG: ["windKmh", fromMs], "WG.BOE": ["gustKmh", fromMs], WR: ["windFrom", tenth] } as const;

const seconds = (value: unknown) => (typeof value === "string" ? Date.parse(value.replace("CEST", "+02:00").replace("CET", "+01:00")) / 1000 : NaN);

export function parseBolzanoStations(stations: unknown, sensors: unknown): AlpineStation[] | null {
  const features = record(stations)?.features;
  if (!Array.isArray(features) || !Array.isArray(sensors)) return null;
  const samples = new Map<string, Sample[]>();
  for (const entry of sensors) {
    const row = record(entry);
    const type = row?.TYPE;
    const at = seconds(row?.DATE);
    if (!row || typeof row.SCODE !== "string" || typeof type !== "string" || !Object.hasOwn(SENSORS, type) || !Number.isFinite(at)) continue;
    const [field, convert] = SENSORS[type as keyof typeof SENSORS];
    const list = samples.get(row.SCODE) ?? [];
    list.push({ at, field, value: convert(number(row.VALUE)) });
    samples.set(row.SCODE, list);
  }
  return features.flatMap((entry) => {
    const properties = record(record(entry)?.properties);
    const lat = number(properties?.LAT);
    const lng = number(properties?.LONG);
    const elevation = number(properties?.ALT);
    const { SCODE: id, NAME_D: german, NAME_I: italian } = properties ?? {};
    if (typeof id !== "string" || typeof german !== "string" || lat === null || lng === null || elevation === null) return [];
    const values = latestValues(samples.get(id) ?? []);
    const name = typeof italian === "string" && italian !== german ? `${german} / ${italian}` : german;
    return values ? [{ id, name, lat, lng, elevation: Math.round(elevation), ...values }] : [];
  });
}
