/**
 * Relais des stations de la Province de Bolzano, côté serveur : les capteurs au plus toutes les dix minutes, la liste
 * des stations une fois par jour. Aucune coordonnée ne lui est envoyée.
 */
import { parseBolzanoStations } from "@/features/meteo-avalanches/meteo/logique/bolzano";
import type { AlpineAnswer } from "@/features/meteo-avalanches/meteo/donnees/geosphere-server";
import { keepAnswer } from "@/features/meteo-avalanches/meteo/donnees/kept";
import { FETCH_TIMEOUT_MS } from "@/features/meteo-avalanches/meteo/donnees/snow-server";
import { providers } from "@/shared/providers";

const DIRECTORY_KEEP_MS = 24 * 3600_000;

type Options = { url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };
type Directory = { status: "ok"; body: unknown } | { status: "failed" };

export function createBolzanoRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  const ask = async (path: string): Promise<unknown> => {
    const response = await fetcher(`${url}${path}`, { cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    return response.ok ? response.json() : null;
  };

  const directory = keepAnswer<Directory>(async () => {
    try {
      const body = await ask("/stations");
      return body ? { status: "ok", body } : { status: "failed" };
    } catch (error) {
      console.warn("Liste des stations de Bolzano injoignable", error);
      return { status: "failed" };
    }
  }, now, DIRECTORY_KEEP_MS);

  const measures = keepAnswer<AlpineAnswer>(async () => {
    const list = await directory();
    if (list.status !== "ok") return { status: "failed" };
    try {
      const stations = parseBolzanoStations(list.body, await ask("/sensors"));
      return stations?.length ? { status: "ok", stations, receivedAt: now() } : { status: "failed" };
    } catch (error) {
      console.warn("Mesures de Bolzano injoignables", error);
      return { status: "failed" };
    }
  }, now);

  return (): Promise<AlpineAnswer> => (url === "off" ? Promise.resolve({ status: "failed" }) : measures());
}

export const readBolzano = createBolzanoRelay({ url: providers.bolzano.enabled ? providers.bolzano.url : "off" });
