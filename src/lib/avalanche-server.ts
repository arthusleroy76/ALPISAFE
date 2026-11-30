/**
 * Relais du bulletin du SLF, côté serveur : ses interfaces ne sont pas dimensionnées pour servir chaque
 * visiteur d'un site, AlpiSafe les sollicite donc au plus une fois toutes les dix minutes par serveur.
 */
import { parseBulletins, type Bulletin } from "@/domain/avalanche/slf";
import { providers } from "@/providers";

export type BulletinAnswer = { status: "ok"; bulletins: Bulletin[]; receivedAt: number } | { status: "failed" };

const KEEP_MS = 10 * 60_000;
const RETRY_MS = 60_000;

type Options = { url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };

export function createBulletinSource({ url, fetcher = fetch, now = Date.now }: Options) {
  let kept: { answer: Promise<BulletinAnswer>; until: number } | null = null;
  const ask = async (): Promise<BulletinAnswer> => {
    try {
      const response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
      const bulletins = response.ok ? parseBulletins(await response.json()) : null;
      if (bulletins) return { status: "ok", bulletins, receivedAt: now() };
      console.warn("Bulletin du SLF illisible", response.status);
    } catch (error) {
      console.warn("Bulletin du SLF injoignable", error);
    }
    return { status: "failed" };
  };
  return (): Promise<BulletinAnswer> => {
    if (url === "off") return Promise.resolve({ status: "failed" });
    if (kept && now() < kept.until) return kept.answer;
    const entry = { answer: ask(), until: now() + KEEP_MS };
    // Un échec n'est retenu qu'une minute, et ne fait pas resservir une réponse plus ancienne.
    void entry.answer.then((answer) => { if (answer.status === "failed") entry.until = now() + RETRY_MS; });
    kept = entry;
    return entry.answer;
  };
}

export const readSwissBulletin = createBulletinSource({ url: providers.avalanche.enabled ? providers.avalanche.url : "off" });
