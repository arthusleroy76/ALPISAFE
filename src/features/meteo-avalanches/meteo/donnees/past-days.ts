import { parsePast, pastUrl, type Past } from "@/features/meteo-avalanches/meteo/logique/past-days";
import type { Level } from "@/features/meteo-avalanches/meteo/logique/levels";
import { providers as configured, type Providers } from "@/shared/providers";

export type PastAnswer = { status: "ok"; past: Past; askedAt: number } | { status: "busy" } | { status: "failed" };

type Options = { provider?: Providers["weather"]; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; timeoutMs?: number; now?: () => number };

export async function fetchPastDays(levels: Level[], options: Options = {}): Promise<PastAnswer> {
  const { provider = configured.weather, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  try {
    const response = await fetcher(pastUrl(provider.url, levels), { credentials: "omit", referrerPolicy: "origin", signal: AbortSignal.timeout(timeoutMs) });
    if (response.status === 429) return { status: "busy" };
    if (!response.ok) return { status: "failed" };
    const past = parsePast(await response.json(), levels);
    return past ? { status: "ok", past, askedAt: now() } : { status: "failed" };
  } catch (error) {
    console.warn("Les derniers jours du modèle sont impossibles à lire", error);
    return { status: "failed" };
  }
}
