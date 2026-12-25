/**
 * Stations automatiques de MétéoSuisse (données ouvertes, collection ogd-smn) : un CSV par station, une ligne toutes
 * les 10 minutes. Codes, unités et fuseau lus dans `ogd-smn_meta_parameters.csv` et la documentation officielle :
 * heures en UTC (fin de l'intervalle), vent en km/h, valeur absente laissée vide.
 * Détail : `docs/superpowers/specs/2026-12-25-stations-meteosuisse-design.md`.
 */
import type { Point } from "./forecast";
import { distanceKm, SNOW_EXPIRED_SECONDS, SNOW_FAR_KM, SNOW_MAX_KM, SNOW_OLD_SECONDS, type SnowNote } from "./snow";

/** `snow` : la station mesure la hauteur de neige. */
export type SwissStation = { code: string; label: string; lat: number; lng: number; elevation: number; snow?: boolean };

export type SwissReading = {
  at: number;
  /** °C à 2 m du sol. */
  air: number | null;
  /** % à 2 m du sol. */
  humidity: number | null;
  /** km/h, moyenne sur 10 min. */
  windKmh: number | null;
  windFrom: number | null;
  /** km/h, pointe d'une seconde sur 10 min. */
  gustKmh: number | null;
  /** mm sur 10 min. */
  rain: number | null;
  /** Minutes de soleil sur les 10 min. */
  sunshine: number | null;
  /** cm. */
  depth: number | null;
};

export const SWISS_STATIONS_SHOWN = 2;
/** Les stations mesurent toutes les 10 minutes. */
export const SWISS_INTERVAL_MINUTES = 10;

/** Nom de la colonne du fichier et plus petite valeur physiquement possible. */
const FIELDS: Array<[keyof Omit<SwissReading, "at">, string, number]> = [
  ["air", "tre200s0", -Infinity],
  ["humidity", "ure200s0", 0],
  ["windKmh", "fu3010z0", 0],
  ["windFrom", "dkl010z0", 0],
  ["gustKmh", "fu3010z1", 0],
  ["rain", "rre150z0", 0],
  ["sunshine", "sre000z0", 0],
  ["depth", "htoauts0", 0],
];
const REQUIRED = ["station_abbr", "reference_timestamp", "tre200s0", "fu3010z0"];

/** « 25.12.2026 11:20 », en UTC ; en secondes, ou `null`. */
const utcSeconds = (text: string | undefined) => {
  const parts = text?.match(/^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/);
  if (!parts) return null;
  const [, day, month, year, hour, minute] = parts.map(Number);
  return Date.UTC(year, month - 1, day, hour, minute) / 1000;
};

/**
 * La dernière ligne de la station qui porte une mesure. Les colonnes sont retrouvées par leur nom.
 * `null` : fichier illisible. `"empty"` : fichier lisible, aucune mesure (début de journée UTC, station muette).
 */
export function parseSwissReading(csv: string, code: string): SwissReading | "empty" | null {
  const [header, ...lines] = csv.split(/\r?\n/);
  const names = header.split(";");
  if (!REQUIRED.every((column) => names.includes(column))) return null;
  let last: SwissReading | null = null;
  for (const line of lines) {
    const cells = line.split(";");
    const cell = (column: string) => cells[names.indexOf(column)];
    const at = utcSeconds(cell("reference_timestamp"));
    if (cell("station_abbr") !== code || at === null || (last && at <= last.at)) continue;
    const reading = { at } as SwissReading;
    for (const [key, column, min] of FIELDS) {
      const text = cell(column);
      const read = text === undefined || text.trim() === "" ? NaN : Number(text);
      reading[key] = Number.isFinite(read) && read >= min ? read : null;
    }
    if (FIELDS.some(([key]) => reading[key] !== null)) last = reading;
  }
  return last ?? "empty";
}

export type NearSwissStation = { station: SwissStation; km: number };

/** Les deux plus proches, dans le même rayon de 40 km que les autres stations. */
export function nearestSwissStations(stations: SwissStation[], point: Point): NearSwissStation[] {
  return stations
    .map((station) => ({ station, km: distanceKm(point, { lat: station.lat, lng: station.lng }) }))
    .filter((entry) => entry.km <= SNOW_MAX_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, SWISS_STATIONS_SHOWN);
}

export type SwissStationView = {
  code: string; label: string; km: number; elevation: number;
  measuresSnow: boolean;
  /** `null` : aucune mesure, ou trop vieille pour être montrée. */
  reading: SwissReading | null;
  measuredAt: number | null;
  ageSeconds: number | null;
  notes: SnowNote[];
};

/** Mêmes seuils que les autres stations : loin, ancienne, absente. */
export function describeSwissStation({ station, km }: NearSwissStation, reading: SwissReading | "empty", nowMs: number): SwissStationView {
  const base = { code: station.code, label: station.label, km, elevation: station.elevation, measuresSnow: station.snow === true };
  const notes: SnowNote[] = km > SNOW_FAR_KM ? ["far"] : [];
  if (reading === "empty") return { ...base, reading: null, measuredAt: null, ageSeconds: null, notes: [...notes, "no-value"] };
  const ageSeconds = Math.max(0, Math.round(nowMs / 1000 - reading.at));
  const timed = { ...base, measuredAt: reading.at, ageSeconds };
  if (ageSeconds > SNOW_EXPIRED_SECONDS) return { ...timed, reading: null, notes: [...notes, "expired"] };
  return { ...timed, reading, notes: ageSeconds > SNOW_OLD_SECONDS ? [...notes, "old"] : notes };
}
