/**
 * Relais du bulletin de Météo-France (BRA), côté serveur : la clé du portail des API de Météo-France
 * reste sur le serveur, et chaque massif n'est demandé qu'au plus une fois toutes les dix minutes.
 */
import { massifById, parseBra, type Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";

export type BraAnswer = { status: "ok"; bulletin: Bra; receivedAt: number } | { status: "none" } | { status: "failed" };

const KEEP_MS = 10 * 60_000;
const RETRY_MS = 60_000;
export const DEFAULT_BRA_URL = "https://public-api.meteofrance.fr/public/DPBRA/v1";

type Options = { key: string; url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };

export function createBraSource({ key, url, fetcher = fetch, now = Date.now }: Options) {
  const kept = new Map<number, { answer: Promise<BraAnswer>; until: number }>();
  const ask = async (massif: number): Promise<BraAnswer> => {
    try {
      const response = await fetcher(`${url}/massif/BRA?id-massif=${massif}&format=xml`, {
        headers: { apikey: key, accept: "application/xml" }, cache: "no-store", signal: AbortSignal.timeout(15_000),
      });
      // Hors saison ou massif sans bulletin : le service n'a rien à donner.
      if (response.status === 404 || response.status === 204) return { status: "none" };
      const bulletin = response.ok ? parseBra(await response.text()) : null;
      if (bulletin && bulletin.massifId === massif) return { status: "ok", bulletin, receivedAt: now() };
      console.warn("Bulletin de Météo-France illisible", massif, response.status);
    } catch (error) {
      console.warn("Bulletin de Météo-France injoignable", error);
    }
    return { status: "failed" };
  };
  return (massif: number): Promise<BraAnswer> => {
    if (!key || !massifById(massif)) return Promise.resolve({ status: "failed" });
    const held = kept.get(massif);
    if (held && now() < held.until) return held.answer;
    const entry = { answer: ask(massif), until: now() + KEEP_MS };
    // Un échec n'est retenu qu'une minute, et ne fait pas resservir une réponse plus ancienne.
    void entry.answer.then((answer) => { if (answer.status === "failed") entry.until = now() + RETRY_MS; });
    kept.set(massif, entry);
    return entry.answer;
  };
}

/** La clé n'existe que sur le serveur : jamais de variable `NEXT_PUBLIC_*`. */
const KEY = process.env.METEOFRANCE_API_KEY?.trim() ?? "";
export const braConfigured = KEY !== "";
export const readFrenchBulletin = createBraSource({ key: KEY, url: process.env.METEOFRANCE_BRA_URL?.trim() || DEFAULT_BRA_URL });
