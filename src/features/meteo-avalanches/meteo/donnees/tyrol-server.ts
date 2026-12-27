/**
 * Relais des stations du Lawinenwarndienst Tirol, côté serveur : le fichier entier du Land est lu au plus une fois toutes
 * les dix minutes. La demande du navigateur ne porte aucune coordonnée : il reçoit la liste et choisit les stations proches.
 */
import { parseTyrolStations, type TyrolStation } from "@/features/meteo-avalanches/meteo/logique/tyrol";
import { FETCH_TIMEOUT_MS } from "@/features/meteo-avalanches/meteo/donnees/snow-server";
import { providers } from "@/shared/providers";

export type TyrolAnswer =
  | { status: "ok"; stations: TyrolStation[]; receivedAt: number; lastModified: number | null }
  | { status: "failed" };

const KEEP_MS = 10 * 60_000;
const RETRY_MS = 60_000;

type Options = { url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };

export function createTyrolRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  let kept: { answer: Promise<TyrolAnswer>; until: number } | null = null;

  const load = async (): Promise<TyrolAnswer> => {
    try {
      const response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      const stations = response.ok ? parseTyrolStations(await response.json()) : null;
      if (!stations?.length) return { status: "failed" };
      const modified = Date.parse(response.headers.get("last-modified") ?? "");
      return { status: "ok", stations, receivedAt: now(), lastModified: Number.isFinite(modified) ? modified : null };
    } catch (error) {
      console.warn("Stations du Tyrol injoignables", error);
      return { status: "failed" };
    }
  };

  return (): Promise<TyrolAnswer> => {
    if (url === "off") return Promise.resolve({ status: "failed" });
    if (!kept || now() >= kept.until) {
      const entry = { answer: load(), until: now() + KEEP_MS };
      void entry.answer.then((answer) => { if (answer.status === "failed") entry.until = now() + RETRY_MS; });
      kept = entry;
    }
    return kept.answer;
  };
}

export const readTyrol = createTyrolRelay({ url: providers.tyrolStations.enabled ? providers.tyrolStations.url : "off" });
