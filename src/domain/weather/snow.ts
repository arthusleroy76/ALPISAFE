/**
 * Hauteur de neige : mesures des stations du SLF d'un côté, valeur du modèle de l'autre. Les deux ne sont jamais
 * moyennées ni comparées ici : une valeur dit « mesure » ou « modèle », jamais les deux.
 * Conditions des sources et seuils : `docs/superpowers/specs/2026-12-21-hauteur-de-neige-design.md`.
 */
import { number, record, type Point } from "./forecast";
import type { LevelForecast, LevelsForecast } from "./levels";

export type SnowStation = { code: string; label: string; lat: number; lng: number; elevation: number; type: "SNOW_FLAT" | "SNOW_SLOPE" };
/** `null` : aucune hauteur lue. Rien n'est complété. */
export type SnowReading = { code: string; measuredAt: number | null; depth: number | null };

/** Seuils d'affichage fixés par AlpiSafe, pas des seuils scientifiques. */
export const SNOW_MAX_KM = 40;
export const SNOW_FAR_KM = 15;
/** Les stations mesurent toutes les 30 minutes. */
export const SNOW_OLD_SECONDS = 3 * 3600;
export const SNOW_EXPIRED_SECONDS = 48 * 3600;
export const SNOW_STATIONS_SHOWN = 3;
/** Le navigateur coupe chaque demande au relais à ce délai. */
export const SNOW_CLIENT_TIMEOUT_MS = 20_000;

/** Seules les stations de neige mesurent la hauteur au sol. */
export function parseSnowStations(raw: unknown): SnowStation[] | null {
  if (!Array.isArray(raw)) return null;
  const stations: SnowStation[] = [];
  for (const entry of raw) {
    const row = record(entry);
    const lat = number(row?.lat);
    const lng = number(row?.lon);
    const elevation = number(row?.elevation);
    if (!row || typeof row.code !== "string" || typeof row.label !== "string" || lat === null || lng === null || elevation === null) continue;
    if (row.type !== "SNOW_FLAT" && row.type !== "SNOW_SLOPE") continue;
    stations.push({ code: row.code, label: row.label, lat, lng, elevation, type: row.type });
  }
  return stations;
}

/** La dernière ligne qui a une hauteur, avec son heure (UTC rendue en secondes). */
export function parseSnowReading(raw: unknown, code: string): SnowReading | null {
  if (!Array.isArray(raw)) return null;
  let last: SnowReading = { code, measuredAt: null, depth: null };
  for (const entry of raw) {
    const row = record(entry);
    const depth = number(row?.HS);
    const stamp = typeof row?.measure_date === "string" ? Date.parse(row.measure_date) : NaN;
    // Une hauteur négative est un bruit de capteur : elle ne s'affiche pas en « −0 cm ».
    if (depth === null || depth < 0 || !Number.isFinite(stamp)) continue;
    const measuredAt = stamp / 1000;
    if (last.measuredAt === null || measuredAt > last.measuredAt) last = { code, measuredAt, depth };
  }
  return last;
}

const EARTH_KM = 6371;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

function distanceKm(a: Point, b: Point) {
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

export type NearStation = { station: SnowStation; km: number };

/** Les plus proches d'abord, dans le rayon de 40 km : aucune station au-delà, et aucune hors de la Suisse et du Liechtenstein. */
export function nearestSnowStations(stations: SnowStation[], point: Point, limit = SNOW_STATIONS_SHOWN): NearStation[] {
  return stations
    .map((station) => ({ station, km: distanceKm(point, { lat: station.lat, lng: station.lng }) }))
    .filter((entry) => entry.km <= SNOW_MAX_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, limit);
}

export type SnowNote = "far" | "old" | "expired" | "no-value";
export type SnowStationView = {
  code: string; label: string; km: number; elevation: number;
  /** cm ; `null` quand la mesure manque ou est trop vieille pour être montrée. */
  depth: number | null;
  measuredAt: number | null;
  ageSeconds: number | null;
  notes: SnowNote[];
};

/** Dit ce qui limite la lecture d'une mesure (loin, ancienne, absente) sans jamais la corriger ni la juger représentative. */
export function describeSnowStation({ station, km }: NearStation, reading: SnowReading | null, nowMs: number): SnowStationView {
  const base = { code: station.code, label: station.label, km, elevation: station.elevation };
  const notes: SnowNote[] = [];
  if (km > SNOW_FAR_KM) notes.push("far");
  if (!reading || reading.depth === null || reading.measuredAt === null) return { ...base, depth: null, measuredAt: null, ageSeconds: null, notes: [...notes, "no-value"] };
  const ageSeconds = Math.max(0, Math.round(nowMs / 1000 - reading.measuredAt));
  if (ageSeconds > SNOW_EXPIRED_SECONDS) return { ...base, depth: null, measuredAt: reading.measuredAt, ageSeconds, notes: [...notes, "expired"] };
  if (ageSeconds > SNOW_OLD_SECONDS) notes.push("old");
  return { ...base, depth: reading.depth, measuredAt: reading.measuredAt, ageSeconds, notes };
}

export type ModelSnowDepth = { level: LevelForecast["level"]; cell: LevelForecast["cell"]; depth: number | null };

/** Neige au sol du modèle à une heure, par étage : la valeur de la maille, pas celle d'une pente. */
export function modelSnowDepth(forecast: LevelsForecast, time: number): ModelSnowDepth[] {
  const index = forecast.times.indexOf(time);
  return forecast.levels.map(({ level, cell, hours }) => ({ level, cell, depth: index < 0 ? null : (hours[index]?.snowDepth ?? null) }));
}
