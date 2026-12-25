/**
 * Relais des webcams de Windy, côté serveur : la clé n'en sort jamais. Les adresses d'images de l'offre
 * gratuite expirent après dix minutes, une réponse n'est donc gardée que cinq.
 */
import { parseWebcams, windyUrl, type WebcamPoint, type WebcamsAnswer } from "@/features/webcams/logique/webcams";

const KEEP_MS = 5 * 60_000;
const WINDOW_MS = 60_000;
/** Demandes envoyées à Windy par minute et par serveur : protège la clé d'un usage abusif. */
const PER_WINDOW = 30;

type Options = { key: string; url?: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };

export function createWebcamSource({ key, url = "https://api.windy.com", fetcher = fetch, now = Date.now }: Options) {
  const kept = new Map<string, { answer: Promise<WebcamsAnswer>; until: number }>();
  let sent: number[] = [];
  const ask = async (address: string): Promise<WebcamsAnswer> => {
    try {
      const response = await fetcher(address, { headers: { "x-windy-api-key": key }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
      const read = response.ok ? parseWebcams(await response.json()) : null;
      if (read) return { status: "ok", ...read, receivedAt: now() };
      console.warn("Webcams de Windy illisibles", response.status);
    } catch (error) {
      console.warn("Windy injoignable", error);
    }
    return { status: "failed" };
  };
  return (point: WebcamPoint): Promise<WebcamsAnswer> => {
    if (!key) return Promise.resolve({ status: "failed" });
    const address = windyUrl(url, point);
    const time = now();
    for (const [known, entry] of kept) if (time >= entry.until) kept.delete(known);
    const known = kept.get(address);
    if (known) return known.answer;
    sent = sent.filter((at) => time - at < WINDOW_MS);
    if (sent.length >= PER_WINDOW) return Promise.resolve({ status: "busy" });
    sent.push(time);
    const entry = { answer: ask(address), until: time + KEEP_MS };
    kept.set(address, entry);
    void entry.answer.then((answer) => { if (answer.status !== "ok" && kept.get(address) === entry) kept.delete(address); });
    return entry.answer;
  };
}

/** La clé n'existe que sur le serveur : jamais de variable `NEXT_PUBLIC_*`. */
const KEY = process.env.WINDY_WEBCAMS_API_KEY?.trim() ?? "";
export const webcamsConfigured = KEY !== "";
export const readWebcams = createWebcamSource({ key: KEY });
