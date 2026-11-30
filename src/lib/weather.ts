import { forecastUrl, metaUrl, MODELS, parseForecast, parseRun, type Forecast, type ModelId, type Point, type Run } from "@/domain/weather/forecast";
import { providers as configured, type Providers } from "@/providers";

export type Runs = Record<ModelId, Run | null>;
export type ForecastAnswer = { status: "ok"; forecast: Forecast; runs: Runs; askedAt: number } | { status: "busy" } | { status: "failed" };

type Options = {
  provider?: Providers["weather"];
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
  now?: () => number;
};

/** La prévision d'abord ; l'heure des calculs ensuite, sans coordonnées. Aucun témoin ni adresse de page détaillée. */
export async function fetchForecast(point: Point, options: Options = {}): Promise<ForecastAnswer> {
  const { provider = configured.weather, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  const get = (url: string) => fetcher(url, { credentials: "omit", referrerPolicy: "origin", signal: AbortSignal.timeout(timeoutMs) });
  const run = async (model: ModelId): Promise<Run | null> => {
    try {
      const response = await get(metaUrl(provider.url, model));
      return response.ok ? parseRun(await response.json()) : null;
    } catch (error) {
      console.warn("Heure du calcul météo inconnue", error);
      return null;
    }
  };
  try {
    const response = await get(forecastUrl(provider.url, point));
    if (response.status === 429) return { status: "busy" };
    if (!response.ok) return { status: "failed" };
    const forecast = parseForecast(await response.json());
    if (!forecast) return { status: "failed" };
    const askedAt = now();
    const runs = Object.fromEntries(await Promise.all(MODELS.map(async (m) => [m.id, await run(m.id)] as const))) as Runs;
    return { status: "ok", forecast, runs, askedAt };
  } catch (error) {
    console.warn("Prévision météo impossible", error);
    return { status: "failed" };
  }
}
