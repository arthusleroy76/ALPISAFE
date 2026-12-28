/**
 * Hauteur et débit des cours d'eau : règles communes à tous les pays, et stations françaises de Hub'Eau, lues par le serveur d'AlpiSafe.
 * Seuils d'affichage fixés par AlpiSafe, pas des seuils scientifiques ; aucune valeur n'est qualifiée (« normal », « fort »).
 * Conditions de la source et conception : `docs/sources-et-licences.md`, `docs/superpowers/specs/2026-12-22-conditions-hors-neige-design.md`.
 */
import { number, record, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

export const HYDRO_RADIUS_KM = 15;
export const HYDRO_SHOWN = 3;
/** Les stations mesurent toutes les 5 à 60 minutes : au-delà de trois heures, la mesure est dite ancienne. */
export const HYDRO_OLD_SECONDS = 3 * 3600;
export const HYDRO_EXPIRED_SECONDS = 48 * 3600;
export const HYDRO_CLIENT_TIMEOUT_MS = 25_000;

export type HydroStation = { code: string; label: string; river: string | null; commune: string | null; lat: number; lng: number; influenceNote: string | null };
/**
 * Hauteur en millimètres, débit en litres par seconde, `measuredAt` en secondes UTC ; `method` : « Mesurée » ou « Calculée » d'après la source.
 * `flaggedOld` : la source signale elle-même une valeur de plus de 24 h, quelle que soit l'heure d'envoi.
 */
export type HydroReading = { value: number; measuredAt: number; method: string | null; flaggedOld?: boolean };
/**
 * `url` : page officielle quand le pays n'est pas la France ; `tyrol` : station du service hydrographique du Land Tirol ;
 * `unverified` : la station publie un débit dont l'unité n'est pas établie, la valeur n'est pas reprise.
 */
export type AbroadStation = { code: string; label: string; river: string | null; lat: number; lng: number; height: HydroReading | null; flow: HydroReading | null; url: string | null; tyrol?: boolean; unverified?: { measuredAt: number } };
export type HydroStationReading = { code: string; label: string; river: string | null; commune?: string | null; lat: number; lng: number; influenceNote?: string | null; url?: string | null; tyrol?: boolean; unverified?: { measuredAt: number }; distanceKm: number; height: HydroReading | null; flow: HydroReading | null };
export type HydroAnswer =
  | { status: "ok"; stations: HydroStationReading[]; radiusKm: number; receivedAt: number }
  | { status: "none"; radiusKm: number }
  | { status: "out" }
  | { status: "failed" };

const STATION_FIELDS = "code_station,libelle_station,libelle_cours_eau,libelle_commune,latitude_station,longitude_station,commentaire_influence_locale_station";
const OBSERVATION_FIELDS = "code_station,date_obs,resultat_obs,grandeur_hydro,libelle_methode_obs";

/** Environ 1 km : ce que Hub'Eau reçoit du serveur d'AlpiSafe. */
export function relayPoint({ lat, lng }: Point): Point {
  const round = (value: number) => Math.round(value * 100) / 100 + 0;
  return { lat: round(lat), lng: round(lng) };
}

/** Rectangle large autour de la France métropolitaine et de la Corse : au-delà, Hub'Eau n'a rien et rien ne lui est demandé. */
export function inHubeauArea({ lat, lng }: Point): boolean {
  return lat >= 41 && lat <= 51.5 && lng >= -5.8 && lng <= 9.9;
}

export function stationsUrl(base: string, point: Point): string {
  const { lat, lng } = relayPoint(point);
  const url = new URL(`${base}/referentiel/stations`);
  url.search = new URLSearchParams({
    latitude: String(lat), longitude: String(lng), distance: String(HYDRO_RADIUS_KM), en_service: "true", format: "json", size: "50", fields: STATION_FIELDS,
  }).toString();
  return url.toString();
}

/** La mesure la plus récente d'une seule grandeur : `H` hauteur, `Q` débit. */
export function observationsUrl(base: string, code: string, grandeur: "H" | "Q"): string {
  const url = new URL(`${base}/observations_tr`);
  url.search = new URLSearchParams({ code_entite: code, grandeur_hydro: grandeur, sort: "desc", size: "1", fields: OBSERVATION_FIELDS }).toString();
  return url.toString();
}

/** Fiche officielle de la station sur l'HydroPortail (SCHAPI/Vigicrues). */
export const stationPageUrl = (code: string) => `https://hydro.eaufrance.fr/stationhydro/${encodeURIComponent(code)}/fiche`;

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** L'altitude du référentiel n'est pas lue : ses valeurs mélangent altitudes et zéros d'échelle. */
export function parseHydroStations(raw: unknown): HydroStation[] | null {
  const data = record(raw)?.data;
  if (!Array.isArray(data)) return null;
  const stations: HydroStation[] = [];
  for (const entry of data) {
    const row = record(entry);
    const lat = number(row?.latitude_station);
    const lng = number(row?.longitude_station);
    const code = text(row?.code_station);
    const label = text(row?.libelle_station);
    if (!row || !code || !label || lat === null || lng === null) continue;
    stations.push({ code, label, river: text(row.libelle_cours_eau), commune: text(row.libelle_commune), lat, lng, influenceNote: text(row.commentaire_influence_locale_station) });
  }
  return stations;
}

export function parseHydroObservation(raw: unknown): HydroReading | null {
  const data = record(raw)?.data;
  if (!Array.isArray(data)) return null;
  const row = record(data[0]);
  const value = number(row?.resultat_obs);
  const stamp = typeof row?.date_obs === "string" ? Date.parse(row.date_obs) : NaN;
  if (value === null || !Number.isFinite(stamp)) return null;
  return { value, measuredAt: stamp / 1000, method: text(row?.libelle_methode_obs) };
}

const EARTH_KM = 6371;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function distanceKm(a: Point, b: Point): number {
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

/** Les plus proches d'abord, dans le rayon : la liste de la source n'est pas triée. */
export function nearestStations<T extends Point>(point: Point, stations: T[], shown = HYDRO_SHOWN, radiusKm = HYDRO_RADIUS_KM): Array<T & { distanceKm: number }> {
  return stations
    .map((station) => ({ ...station, distanceKm: distanceKm(point, station) }))
    .filter((station) => station.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, shown);
}

/** Distance au plus proche segment d'une ligne de points `[longitude, latitude]`, à plat autour du point : juste à quelques dizaines de kilomètres. */
export function distanceToLineKm(point: Point, line: ReadonlyArray<readonly number[]>): number {
  const kmPerDegree = radians(1) * EARTH_KM;
  const flat = ([lng, lat]: readonly number[]) => [(lng - point.lng) * kmPerDegree * Math.cos(radians(point.lat)), (lat - point.lat) * kmPerDegree];
  let best = Infinity;
  for (let i = 0; i < line.length; i += 1) {
    const [ax, ay] = flat(line[i]);
    const [bx, by] = flat(line[i + 1] ?? line[i]);
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const along = length === 0 ? 0 : Math.min(Math.max(-(ax * (bx - ax) + ay * (by - ay)) / length, 0), 1);
    best = Math.min(best, Math.hypot(ax + along * (bx - ax), ay + along * (by - ay)));
  }
  return best;
}

export type ReadingAge = "recent" | "old" | "expired" | "none";
export function describeReading(reading: HydroReading | null, nowSeconds: number): ReadingAge {
  if (!reading) return "none";
  const age = nowSeconds - reading.measuredAt;
  if (age > HYDRO_EXPIRED_SECONDS) return "expired";
  return age > HYDRO_OLD_SECONDS || reading.flaggedOld ? "old" : "recent";
}

const FR = (value: number, digits: number) => value.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** Litres par seconde en mètres cubes par seconde à partir de 1000. */
export const formatFlow = (litersPerSecond: number) => (litersPerSecond >= 1000 ? `${FR(litersPerSecond / 1000, 2)} m³/s` : `${FR(litersPerSecond, 0)} l/s`);
export const formatHeight = (millimeters: number) => `${FR(millimeters / 1000, 2)} m`;
