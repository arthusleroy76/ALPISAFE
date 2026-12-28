/**
 * Relais des stations hydrométriques de Hub'Eau, côté serveur : le navigateur envoie son point à AlpiSafe, qui ne
 * passe à Hub'Eau qu'un point arrondi à 0,01° (environ 1 km), sans l'adresse de la personne. Réponse gardée cinq minutes
 * par point arrondi ; un échec n'est retenu qu'une minute.
 */
import {
  HYDRO_RADIUS_KM, HYDRO_SHOWN, inHubeauArea, nearestStations, observationsUrl, parseHydroObservation, parseHydroStations, relayPoint, stationsUrl,
  type HydroAnswer, type HydroReading, type HydroStationReading,
} from "@/features/debits-et-glace/logique/hydro";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { providers } from "@/shared/providers";

const KEEP_MS = 5 * 60_000;
const RETRY_MS = 60_000;
/** Les stations, puis les mesures : deux délais de suite restent sous celui du navigateur. */
export const FETCH_TIMEOUT_MS = 8_000;
/** Cache borné : un point par kilomètre, les plus anciens sortent d'abord. */
const MAX_KEPT = 200;

type Options = { base: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number; timeoutMs?: number };
type Kept = { answer: Promise<HydroAnswer>; until: number };

export function createHydroRelay({ base, fetcher = fetch, now = Date.now, timeoutMs = FETCH_TIMEOUT_MS }: Options) {
  const off = base === "off";
  const kept = new Map<string, Kept>();

  const get = async (url: string) => {
    const response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
    return response.ok ? ((await response.json()) as unknown) : null;
  };
  /** Une grandeur qui ne répond pas rend « aucune mesure » sans faire tomber la station. */
  const latest = async (code: string, grandeur: "H" | "Q"): Promise<HydroReading | null> => {
    try {
      return parseHydroObservation(await get(observationsUrl(base, code, grandeur)));
    } catch (error) {
      console.warn("Mesure hydrométrique injoignable", error);
      return null;
    }
  };

  const ask = async (point: Point): Promise<HydroAnswer> => {
    const list = parseHydroStations(await get(stationsUrl(base, point)));
    if (!list) return { status: "failed" };
    const near = nearestStations(point, list, HYDRO_SHOWN, HYDRO_RADIUS_KM);
    if (near.length === 0) return { status: "none", radiusKm: HYDRO_RADIUS_KM };
    const stations: HydroStationReading[] = await Promise.all(
      near.map(async (station) => {
        const [height, flow] = await Promise.all([latest(station.code, "H"), latest(station.code, "Q")]);
        return { ...station, height, flow };
      }),
    );
    return { status: "ok", stations, radiusKm: HYDRO_RADIUS_KM, receivedAt: now() };
  };

  const read = async (raw: Point): Promise<HydroAnswer> => {
    if (off) return { status: "failed" };
    if (!inHubeauArea(raw)) return { status: "out" };
    const point = relayPoint(raw);
    const key = `${point.lat},${point.lng}`;
    let entry = kept.get(key);
    if (!entry || now() >= entry.until) {
      const fresh: Kept = {
        answer: ask(point).catch((error): HydroAnswer => { console.warn("Stations hydrométriques injoignables", error); return { status: "failed" }; }),
        until: now() + KEEP_MS,
      };
      void fresh.answer.then((value) => { if (value.status === "failed") fresh.until = now() + RETRY_MS; });
      if (kept.size >= MAX_KEPT) kept.delete(kept.keys().next().value as string);
      kept.set(key, fresh);
      entry = fresh;
    }
    return entry.answer;
  };

  return { read };
}

export const readHydro = createHydroRelay({ base: providers.hubeau.enabled ? providers.hubeau.url : "off" });

const headers = { "cache-control": "no-store" } as const;
const coordinate = (raw: string | null, max: number) => {
  if (raw === null || raw.trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) && Math.abs(value) <= max ? value : null;
};

/** 400 si les coordonnées sont mal formées, 404 si la source est coupée, 502 si elle n'a pas répondu. Sert à tous les relais du domaine. */
export async function answerHydro<T extends { status: string }>(latRaw: string | null, lngRaw: string | null, relay: { read: (point: Point) => Promise<T> }, enabled: boolean) {
  const failed = { status: "failed" } as const;
  if (!enabled) return { status: 404, body: failed, headers };
  const lat = coordinate(latRaw, 90);
  const lng = coordinate(lngRaw, 180);
  if (lat === null || lng === null) return { status: 400, body: failed, headers };
  const body = await relay.read({ lat, lng });
  return { status: body.status === "failed" ? 502 : 200, body, headers };
}
