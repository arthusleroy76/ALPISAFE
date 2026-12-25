import { iceUrl, parseIce, type IceSeries } from "@/features/debits-et-glace/logique/ice";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { providers as configured, type Providers } from "@/shared/providers";

export type IceAnswer = { status: "ok"; series: IceSeries; askedAt: number } | { status: "busy" } | { status: "failed" };

type Options = {
  provider?: Providers["weather"];
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
  now?: () => number;
};

/** Température de l'air des sept derniers jours, au clic : un seul appel, comme la prévision du point. */
export async function fetchIce(point: Point, elevation: number | null, options: Options = {}): Promise<IceAnswer> {
  const { provider = configured.weather, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  try {
    const response = await fetcher(iceUrl(provider.url, point, elevation), { credentials: "omit", referrerPolicy: "origin", signal: AbortSignal.timeout(timeoutMs) });
    if (response.status === 429) return { status: "busy" };
    if (!response.ok) return { status: "failed" };
    const series = parseIce(await response.json());
    return series ? { status: "ok", series, askedAt: now() } : { status: "failed" };
  } catch (error) {
    console.warn("Repère de gel impossible", error);
    return { status: "failed" };
  }
}
