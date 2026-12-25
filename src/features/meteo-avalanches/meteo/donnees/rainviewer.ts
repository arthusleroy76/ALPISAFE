import { parseRainviewer, type RainviewerData } from "@/features/meteo-avalanches/meteo/logique/layers";
import { providers as configured, type Providers } from "@/shared/providers";

export type RainviewerAnswer = ({ status: "ok" } & RainviewerData) | { status: "failed" };

type Options = {
  provider?: Providers["rainviewer"];
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

/** Lu à la demande, au choix de la couche radar : rien n'est envoyé à RainViewer avant ce choix. */
export async function fetchRainviewer({ provider = configured.rainviewer, fetcher = fetch, timeoutMs = 10_000 }: Options = {}): Promise<RainviewerAnswer> {
  if (!provider.enabled) return { status: "failed" };
  try {
    const response = await fetcher(provider.url, { credentials: "omit", referrerPolicy: "origin", signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) return { status: "failed" };
    const parsed = parseRainviewer(await response.json());
    return parsed ? { status: "ok", ...parsed } : { status: "failed" };
  } catch (error) {
    console.warn("RainViewer injoignable", error);
    return { status: "failed" };
  }
}
