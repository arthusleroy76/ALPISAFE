/**
 * Meteotrentino, `getLastDataOfMeteoStation` (XML, deux jours de mesures) : hauteur de neige (cm), air (°C),
 * vent et rafale à 10 m (m/s), direction. Heures données avec leur décalage (« +01 »).
 */
import { fromMs, latestValues, tenth, type AlpineValues, type Sample } from "./alpine-stations";

/** `latestValues` juge la hauteur de neige, négative comprise. */
const raw = (value: number | null) => value;
/** La liste des stations ne dit pas qui mesure la neige : celles de `trentino-stations.json` en donnaient le 27/12/2026. */
export const TRENTINO_MAX_CODES = 3;

const FIELDS = [
  ["snow_depth", "value", "depth", raw],
  ["air_temperature", "value", "air", tenth],
  ["wind10m", "speed_value", "windKmh", fromMs],
  ["wind10m", "windgust", "gustKmh", fromMs],
  ["wind10m", "direction_value", "windFrom", tenth],
] as const;

const tag = (block: string, name: string) => block.match(new RegExp(`<${name}>([^<]*)</${name}>`))?.[1]?.trim();

export function parseTrentinoReading(xml: string): (AlpineValues & { measuredAt: number }) | null {
  const samples: Sample[] = FIELDS.flatMap(([element, child, field, convert]) =>
    Array.from(xml.matchAll(new RegExp(`<${element}[\\s>][\\s\\S]*?</${element}>`, "g"))).flatMap(([block]) => {
      const at = Date.parse((tag(block, "date") ?? "").replace(/([+-]\d\d)$/, "$1:00")) / 1000;
      const text = tag(block, child);
      const value = text ? Number(text) : NaN;
      return Number.isFinite(at) ? [{ at, field, value: convert(Number.isFinite(value) ? value : null) }] : [];
    }));
  return latestValues(samples);
}
