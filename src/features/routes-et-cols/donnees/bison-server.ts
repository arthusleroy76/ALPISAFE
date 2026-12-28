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

/** Un fichier lu une fois par quart d'heure pour tout le monde ; un échec se retente après une minute. */
export function createFileRelay<T>(name: string, parse: (text: string, now: number) => T | null, { url, fetcher = fetch, now = Date.now }: Options) {
  type Answer = ({ status: "ok" } & T) | { status: "failed" };
  let kept: { answer: Promise<Answer>; until: number } | null = null;

  const ask = async (): Promise<Answer> => {
    const response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    const file = response.ok ? parse(await response.text(), now()) : null;
    return file ? { status: "ok", ...file } : { status: "failed" };
  };

  const read = (): Promise<Answer> => {
    if (kept && now() < kept.until) return kept.answer;
    const fresh = {
      answer: ask().catch((error): Answer => { console.warn(`${name} injoignable`, error); return { status: "failed" }; }),
      until: now() + KEEP_MS,
    };
    kept = fresh;
    void fresh.answer.then((answer) => { if (answer.status === "failed") fresh.until = now() + RETRY_MS; });
    return fresh.answer;
  };

  return { read };
}

export const createBisonRelay = (options: Options) => createFileRelay<BisonFile>("Bison Futé", parseBisonFute, options);

export const bisonRelay = createBisonRelay({ url: providers.bisonFute.url });
