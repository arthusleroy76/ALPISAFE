/**
 * Relais de Meteotrentino, côté serveur. Le service répond une station à la fois (environ 120 Ko) : seules les stations
 * demandées sont lues, trois au plus, parmi la liste figée, et chacune au plus toutes les dix minutes.
 * La demande porte des codes de station, jamais de coordonnée.
 */
import type { AlpineStation } from "@/features/meteo-avalanches/meteo/logique/alpine-stations";
import { parseTrentinoReading, TRENTINO_MAX_CODES } from "@/features/meteo-avalanches/meteo/logique/trentino";
import { keepAnswer } from "@/features/meteo-avalanches/meteo/donnees/kept";
import { FETCH_TIMEOUT_MS } from "@/features/meteo-avalanches/meteo/donnees/snow-server";
import list from "@/features/meteo-avalanches/meteo/donnees/trentino-stations.json";
import { providers } from "@/shared/providers";

export type TrentinoAnswer =
  | { status: "ok"; stations: AlpineStation[]; partial: boolean; receivedAt: number }
  | { status: "failed" }
  | { status: "refused" };

type Options = { url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };
type Reading = { status: "ok"; station: AlpineStation | null; receivedAt: number } | { status: "failed" };

export function createTrentinoRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  const readers = new Map(list.stations.map(({ code, name, lat, lng, elevation }) => [code, keepAnswer<Reading>(async () => {
    try {
      const response = await fetcher(`${url}/getLastDataOfMeteoStation?codice=${code}`, { cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      const xml = response.ok ? await response.text() : "";
      if (!xml.includes("<lastData")) return { status: "failed" };
      const values = parseTrentinoReading(xml);
      return { status: "ok", station: values && { id: code, name, lat, lng, elevation, ...values }, receivedAt: now() };
    } catch (error) {
      console.warn("Station de Meteotrentino injoignable", code, error);
      return { status: "failed" };
    }
  }, now)]));

  return async (codes: string[]): Promise<TrentinoAnswer> => {
    if (codes.length === 0 || codes.length > TRENTINO_MAX_CODES || !codes.every((code) => readers.has(code))) return { status: "refused" };
    if (url === "off") return { status: "failed" };
    const readings = await Promise.all(codes.map((code) => readers.get(code)!()));
    const read = readings.filter((reading) => reading.status === "ok");
    if (read.length === 0) return { status: "failed" };
    return { status: "ok", stations: read.flatMap((reading) => (reading.station ? [reading.station] : [])), partial: read.length < codes.length, receivedAt: Math.min(...read.map((reading) => reading.receivedAt)) };
  };
}

export const readTrentino = createTrentinoRelay({ url: providers.trentino.enabled ? providers.trentino.url : "off" });
