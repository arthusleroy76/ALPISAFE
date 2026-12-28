/**
 * Relais des stations TAWES de GeoSphere Austria, côté serveur. Une seule demande de mesures pour toutes les stations,
 * au plus toutes les dix minutes (6 par heure), et la liste des stations une fois par jour : la limite du service est
 * de 5 demandes par seconde et 240 par heure. Aucune coordonnée ne lui est envoyée.
 */
import type { AlpineStation } from "@/features/meteo-avalanches/meteo/logique/alpine-stations";
import { GEOSPHERE_PARAMETERS, parseGeosphereDirectory, parseGeosphereStations, type GeosphereSite } from "@/features/meteo-avalanches/meteo/logique/geosphere";
import { keepAnswer } from "@/features/meteo-avalanches/meteo/donnees/kept";
import { FETCH_TIMEOUT_MS } from "@/features/meteo-avalanches/meteo/donnees/snow-server";
import { providers } from "@/shared/providers";

export type AlpineAnswer = { status: "ok"; stations: AlpineStation[]; receivedAt: number } | { status: "failed" };

const DATASET = "tawes-v1-10min";
/** Assez long pour montrer une station qui s'est tue depuis peu, avec son heure. */
const HISTORY_MS = 4 * 3600_000;
const DIRECTORY_KEEP_MS = 24 * 3600_000;

type Options = { url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };
type Directory = { status: "ok"; sites: GeosphereSite[] } | { status: "failed" };

export function createGeosphereRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  const ask = async (path: string): Promise<unknown> => {
    const response = await fetcher(`${url}${path}`, { cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    return response.ok ? response.json() : null;
  };

  const directory = keepAnswer<Directory>(async () => {
    try {
      const sites = parseGeosphereDirectory(await ask(`/current/${DATASET}/metadata`));
      return sites?.length ? { status: "ok", sites } : { status: "failed" };
    } catch (error) {
      console.warn("Liste des stations de GeoSphere Austria injoignable", error);
      return { status: "failed" };
    }
  }, now, DIRECTORY_KEEP_MS);

  const measures = keepAnswer<AlpineAnswer>(async () => {
    const list = await directory();
    if (list.status !== "ok") return { status: "failed" };
    const minute = (ms: number) => new Date(ms).toISOString().slice(0, 16);
    const query = new URLSearchParams({
      parameters: GEOSPHERE_PARAMETERS, station_ids: list.sites.map((site) => site.id).join(","),
      start: minute(now() - HISTORY_MS), end: minute(now()),
    });
    try {
      const stations = parseGeosphereStations(await ask(`/historical/${DATASET}?${query}`), list.sites);
      return stations?.length ? { status: "ok", stations, receivedAt: now() } : { status: "failed" };
    } catch (error) {
      console.warn("Mesures de GeoSphere Austria injoignables", error);
      return { status: "failed" };
    }
  }, now);

  return (): Promise<AlpineAnswer> => (url === "off" ? Promise.resolve({ status: "failed" }) : measures());
}

export const readGeosphere = createGeosphereRelay({ url: providers.geosphere.enabled ? providers.geosphere.url : "off" });
