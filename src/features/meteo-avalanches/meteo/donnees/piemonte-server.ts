/**
 * Relais des hauteurs de neige d'Arpa Piemonte, côté serveur : le relevé au plus toutes les dix minutes, la liste des
 * stations une fois par jour. Aucune coordonnée ne lui est envoyée.
 */
import { parsePiemonteStations } from "@/features/meteo-avalanches/meteo/logique/piemonte";
import type { AlpineAnswer } from "@/features/meteo-avalanches/meteo/donnees/geosphere-server";
import { keepAnswer } from "@/features/meteo-avalanches/meteo/donnees/kept";
import { FETCH_TIMEOUT_MS } from "@/features/meteo-avalanches/meteo/donnees/snow-server";
import { providers } from "@/shared/providers";

const DIRECTORY_KEEP_MS = 24 * 3600_000;

type Options = { url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };
type Directory = { status: "ok"; body: unknown } | { status: "failed" };

export function createPiemonteRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  const ask = async (path: string): Promise<unknown> => {
    const response = await fetcher(`${url}${path}`, { cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    return response.ok ? response.json() : null;
  };

  const directory = keepAnswer<Directory>(async () => {
    try {
      const body = await ask("/pie_anag");
      return body ? { status: "ok", body } : { status: "failed" };
    } catch (error) {
      console.warn("Liste des stations du Piémont injoignable", error);
      return { status: "failed" };
    }
  }, now, DIRECTORY_KEEP_MS);

  const measures = keepAnswer<AlpineAnswer>(async () => {
    const list = await directory();
    if (list.status !== "ok") return { status: "failed" };
    try {
      const stations = parsePiemonteStations(list.body, await ask("/pie_neve"));
      return stations?.length ? { status: "ok", stations, receivedAt: now() } : { status: "failed" };
    } catch (error) {
      console.warn("Relevés de neige du Piémont injoignables", error);
      return { status: "failed" };
    }
  }, now);

  return (): Promise<AlpineAnswer> => (url === "off" ? Promise.resolve({ status: "failed" }) : measures());
}

export const readPiemonte = createPiemonteRelay({ url: providers.piemonte.enabled ? providers.piemonte.url : "off" });
