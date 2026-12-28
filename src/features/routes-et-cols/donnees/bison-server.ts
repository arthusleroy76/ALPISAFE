/**
 * Relais du fichier Bison Futé (1,4 Mo, sans CORS). Le fichier entier est lu une fois par quart d'heure et rendu à tous :
 * le navigateur filtre autour du départ, AlpiSafe ne reçoit donc aucun point.
 */
import { parseBisonFute, type BisonFile } from "@/features/routes-et-cols/logique/bison";
import { providers } from "@/shared/providers";

export type BisonAnswer = ({ status: "ok" } & BisonFile) | { status: "failed" };

const KEEP_MS = 15 * 60_000;
const RETRY_MS = 60_000;
const TIMEOUT_MS = 20_000;

type Options = { url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };

export function createBisonRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  let kept: { answer: Promise<BisonAnswer>; until: number } | null = null;

  const ask = async (): Promise<BisonAnswer> => {
    const response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    const file = response.ok ? parseBisonFute(await response.text(), now()) : null;
    return file ? { status: "ok", ...file } : { status: "failed" };
  };

  const read = (): Promise<BisonAnswer> => {
    if (kept && now() < kept.until) return kept.answer;
    const fresh = {
      answer: ask().catch((error): BisonAnswer => { console.warn("Bison Futé injoignable", error); return { status: "failed" }; }),
      until: now() + KEEP_MS,
    };
    kept = fresh;
    void fresh.answer.then((answer) => { if (answer.status === "failed") fresh.until = now() + RETRY_MS; });
    return fresh.answer;
  };

  return { read };
}

export const bisonRelay = createBisonRelay({ url: providers.bisonFute.url });
