/**
 * Stations de neige d'Arpa Piemonte : `pie_anag` (liste) et `pie_neve` (hauteur de neige validée, relevé quotidien
 * de 8 h, heure italienne). Le jeu validé ne donne ni air ni vent.
 */
import { tenth, type AlpineStation } from "./alpine-stations";
import { number, record } from "./forecast";

export function parsePiemonteStations(registry: unknown, snow: unknown): AlpineStation[] | null {
  if (!Array.isArray(registry) || !Array.isArray(snow)) return null;
  const latest = new Map<string, { measuredAt: number; depth: number }>();
  for (const entry of snow) {
    const row = record(entry);
    const measuredAt = typeof row?.date === "string" ? Date.parse(row.date) / 1000 : NaN;
    const depth = number(row?.validated_snow_height);
    if (!row || typeof row.station_code !== "string" || depth === null || !Number.isFinite(measuredAt)) continue;
    const kept = latest.get(row.station_code);
    if (!kept || measuredAt > kept.measuredAt) latest.set(row.station_code, { measuredAt, depth });
  }
  return registry.flatMap((entry) => {
    const row = record(entry);
    const lat = number(row?.lat);
    const lng = number(row?.lng);
    const elevation = number(row?.quote);
    if (!row || typeof row.station_code !== "string" || typeof row.name !== "string" || lat === null || lng === null || elevation === null) return [];
    const reading = latest.get(row.station_code);
    // Dernier relevé négatif : pas de repli sur la veille, et le jeu n'a rien d'autre à montrer.
    if (!reading || reading.depth < 0) return [];
    return [{ id: row.station_code, name: row.name, lat, lng, elevation, measuredAt: reading.measuredAt, depth: tenth(reading.depth), air: null, windKmh: null, gustKmh: null, windFrom: null }];
  });
}
