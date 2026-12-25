import { aloftUrl, parseAloft, type AloftForecast, type AloftModelId } from "@/features/meteo-avalanches/meteo/logique/aloft";
import { compareMetaUrl, compareUrl, COMPARE_MODELS, parseComparison, type CompareModelId, type Comparison } from "@/features/meteo-avalanches/meteo/logique/compare";
import { levelsUrl, parseLevels, type Level, type LevelsForecast } from "@/features/meteo-avalanches/meteo/logique/levels";
import { forecastUrl, metaUrl, MODELS, parseForecast, parseRun, type Forecast, type ModelId, type Point, type Run } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { providers as configured, type Providers } from "@/shared/providers";

export type Runs = Record<ModelId, Run | null>;
export type ForecastAnswer = { status: "ok"; forecast: Forecast; runs: Runs; askedAt: number } | { status: "busy" } | { status: "failed" };

export type CompareRuns = Record<CompareModelId, Run | null>;
export type ComparisonAnswer = { status: "ok"; comparison: Comparison; runs: CompareRuns; askedAt: number } | { status: "busy" } | { status: "failed" };

export type LevelsAnswer = { status: "ok"; forecast: LevelsForecast; askedAt: number } | { status: "busy" } | { status: "failed" };

export type AloftAnswer = { status: "ok"; forecast: AloftForecast; askedAt: number } | { status: "busy" } | { status: "outside" } | { status: "failed" };

type Options = {
  /** Altitude pour la correction du service : la comparaison d'un étage d'altitude. */
  elevation?: number;
  provider?: Providers["weather"];
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
  now?: () => number;
};

/** Même garde (témoin, référent) sur chaque appel : la prévision d'un point et la comparaison de modèles. */
const guarded = (fetcher: NonNullable<Options["fetcher"]>, timeoutMs: number) => (url: string) =>
  fetcher(url, { credentials: "omit", referrerPolicy: "origin", signal: AbortSignal.timeout(timeoutMs) });

async function fetchRun(get: (url: string) => Promise<Response>, url: string): Promise<Run | null> {
  try {
    const response = await get(url);
    return response.ok ? parseRun(await response.json()) : null;
  } catch (error) {
    console.warn("Heure du calcul météo inconnue", error);
    return null;
  }
}

/** La prévision d'abord ; l'heure des calculs ensuite, sans coordonnées. Aucun témoin ni adresse de page détaillée. */
export async function fetchForecast(point: Point, options: Options = {}): Promise<ForecastAnswer> {
  const { provider = configured.weather, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  const get = guarded(fetcher, timeoutMs);
  try {
    const response = await get(forecastUrl(provider.url, point));
    if (response.status === 429) return { status: "busy" };
    if (!response.ok) return { status: "failed" };
    const forecast = parseForecast(await response.json());
    if (!forecast) return { status: "failed" };
    const askedAt = now();
    const runs = Object.fromEntries(await Promise.all(MODELS.map(async (m) => [m.id, await fetchRun(get, metaUrl(provider.url, m.id))] as const))) as Runs;
    return { status: "ok", forecast, runs, askedAt };
  } catch (error) {
    console.warn("Prévision météo impossible", error);
    return { status: "failed" };
  }
}

/** Quatre modèles demandés ensemble, sur le même point arrondi : rien n'est envoyé avant l'appel. */
export async function fetchComparison(point: Point, options: Options = {}): Promise<ComparisonAnswer> {
  const { elevation, provider = configured.weather, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  const get = guarded(fetcher, timeoutMs);
  try {
    const response = await get(compareUrl(provider.url, point, elevation));
    if (response.status === 429) return { status: "busy" };
    if (!response.ok) return { status: "failed" };
    const comparison = parseComparison(await response.json());
    if (!comparison) return { status: "failed" };
    const askedAt = now();
    const runs = Object.fromEntries(
      await Promise.all(COMPARE_MODELS.map(async (m) => [m.id, await fetchRun(get, compareMetaUrl(provider.url, m.metaId))] as const)),
    ) as CompareRuns;
    return { status: "ok", comparison, runs, askedAt };
  } catch (error) {
    console.warn("Comparaison météo impossible", error);
    return { status: "failed" };
  }
}

/** Tous les étages dans une seule demande, sans heure de calcul : le modèle est celui de la prévision du point. */
export async function fetchLevels(levels: Level[], options: Options = {}): Promise<LevelsAnswer> {
  const { provider = configured.weather, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  const get = guarded(fetcher, timeoutMs);
  try {
    const response = await get(levelsUrl(provider.url, levels));
    if (response.status === 429) return { status: "busy" };
    if (!response.ok) return { status: "failed" };
    const forecast = parseLevels(await response.json(), levels);
    return forecast ? { status: "ok", forecast, askedAt: now() } : { status: "failed" };
  } catch (error) {
    console.warn("Prévision par étages impossible", error);
    return { status: "failed" };
  }
}

/** Un seul modèle par demande. `outside` : le modèle ne couvre pas ce lieu, ce n'est pas une panne. */
export async function fetchAloft(point: Point, model: AloftModelId, options: Options = {}): Promise<AloftAnswer> {
  const { provider = configured.weather, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  const get = guarded(fetcher, timeoutMs);
  try {
    const response = await get(aloftUrl(provider.url, point, model));
    if (response.status === 429) return { status: "busy" };
    if (response.status === 400) return { status: /no data is available/i.test(await response.text()) ? "outside" : "failed" };
    if (!response.ok) return { status: "failed" };
    const forecast = parseAloft(await response.json());
    return forecast ? { status: "ok", forecast, askedAt: now() } : { status: "failed" };
  } catch (error) {
    console.warn("Prévision en altitude libre impossible", error);
    return { status: "failed" };
  }
}
