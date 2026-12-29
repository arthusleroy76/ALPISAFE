import { aloftUrls, parseAloft, type AloftForecast, type AloftModelId, type Levels } from "@/features/meteo-avalanches/meteo/logique/aloft";
import { compareMetaUrl, compareUrl, GROUP_MODELS, parseComparison, type CompareGroup, type CompareModelId, type Comparison, type ModelInfo, type ModelKey } from "@/features/meteo-avalanches/meteo/logique/compare";
import { ensembleMetaUrl, ensembleUrl, parseEnsemble, parseSnow, SNOW_MODELS, snowUrl, type Ensemble, type Range } from "@/features/meteo-avalanches/meteo/logique/ensemble";
import { levelsUrl, parseLevels, type Level, type LevelsForecast } from "@/features/meteo-avalanches/meteo/logique/levels";
import { forecastUrl, metaUrl, MODELS, parseForecast, parseRun, type Forecast, type ModelId, type Point, type Run } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { providers as configured, type Providers } from "@/shared/providers";

export type Runs = Record<ModelId, Run | null>;
export type ForecastAnswer = { status: "ok"; forecast: Forecast; runs: Runs; askedAt: number } | { status: "busy" } | { status: "failed" };

export type CompareRuns<Id extends ModelKey = CompareModelId> = Record<Id, Run | null>;
export type ComparisonAnswer<Id extends ModelKey = CompareModelId> =
  | { status: "ok"; comparison: Comparison<Id>; runs: CompareRuns<Id>; askedAt: number }
  | { status: "busy" }
  | { status: "failed" };

export type SnowDay = { model: (typeof SNOW_MODELS)[number]["id"]; elevation: number | null; members: number; range: Range };
/** `failed` : un service n'a pas répondu ; les jours déjà lus restent, aucun autre modèle n'est essayé. */
export type SnowAnswer = { days: Record<string, SnowDay>; failed: boolean };

export type EnsembleAnswer = { status: "ok"; ensemble: Ensemble; snow: SnowAnswer; run: Run | null; askedAt: number } | { status: "busy" } | { status: "outside" } | { status: "failed" };

export type LevelsAnswer = { status: "ok"; forecast: LevelsForecast; askedAt: number } | { status: "busy" } | { status: "failed" };

export type AloftAnswer = { status: "ok"; forecast: AloftForecast; askedAt: number } | { status: "busy" } | { status: "outside" } | { status: "failed" };

type Options = {
  /** Altitude pour la correction du service : la comparaison d'un étage d'altitude. */
  elevation?: number;
  /** Jours passés demandés aux étages : la nuit d'avant une sortie du jour. */
  pastDays?: number;
  /** Les quatre modèles par défaut, ou ceux à maille fine. */
  group?: CompareGroup;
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

/** Un groupe de modèles demandés ensemble, sur le même point arrondi : rien n'est envoyé avant l'appel. */
export async function fetchComparison<Id extends ModelKey = CompareModelId>(point: Point, options: Options = {}): Promise<ComparisonAnswer<Id>> {
  const { group = "main", elevation, provider = configured.weather, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  const get = guarded(fetcher, timeoutMs);
  try {
    const models = GROUP_MODELS[group] as readonly ModelInfo<Id>[];
    const response = await get(compareUrl(provider.url, point, elevation, group));
    if (response.status === 429) return { status: "busy" };
    if (!response.ok) return { status: "failed" };
    const comparison = parseComparison(await response.json(), models);
    if (!comparison) return { status: "failed" };
    const askedAt = now();
    const runs = Object.fromEntries(
      await Promise.all(models.map(async (m) => [m.id, await fetchRun(get, compareMetaUrl(provider.url, m.metaId))] as const)),
    ) as CompareRuns<Id>;
    return { status: "ok", comparison, runs, askedAt };
  } catch (error) {
    console.warn("Comparaison météo impossible", error);
    return { status: "failed" };
  }
}

/** Tous les étages dans une seule demande, sans heure de calcul : le modèle est celui de la prévision du point. */
export async function fetchLevels(levels: Level[], options: Options = {}): Promise<LevelsAnswer> {
  const { pastDays, provider = configured.weather, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  const get = guarded(fetcher, timeoutMs);
  try {
    const response = await get(levelsUrl(provider.url, levels, pastDays));
    if (response.status === 429) return { status: "busy" };
    if (!response.ok) return { status: "failed" };
    const forecast = parseLevels(await response.json(), levels);
    return forecast ? { status: "ok", forecast, askedAt: now() } : { status: "failed" };
  } catch (error) {
    console.warn("Prévision par étages impossible", error);
    return { status: "failed" };
  }
}

/** 429 : service saturé ; 400 « No data is available » : lieu hors du modèle, pas une panne. */
async function refusal(response: Response): Promise<"busy" | "outside" | "failed" | null> {
  if (response.ok) return null;
  if (response.status === 429) return "busy";
  return response.status === 400 && /no data is available/i.test(await response.text()) ? "outside" : "failed";
}

/** Un seul modèle par demande : le ciel, puis le vent aux niveaux de pression quand le modèle les sert. */
export async function fetchAloft(point: Point, model: AloftModelId, levels: Levels, options: Options = {}): Promise<AloftAnswer> {
  const { provider = configured.weather, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  const get = guarded(fetcher, timeoutMs);
  try {
    const responses = await Promise.all(aloftUrls(provider.url, point, model, levels).map(get));
    for (const response of responses) {
      const status = await refusal(response);
      if (status) return { status };
    }
    const [sky, wind = null] = await Promise.all(responses.map((response) => response.json()));
    const forecast = parseAloft(sky, wind, levels);
    return forecast ? { status: "ok", forecast, askedAt: now() } : { status: "failed" };
  } catch (error) {
    console.warn("Prévision en altitude libre impossible", error);
    return { status: "failed" };
  }
}

/** Jour par jour, le modèle le plus fin qui répond. Le suivant n'est demandé que s'il manque encore des jours. */
async function fetchSnow(get: (url: string) => Promise<Response>, base: string, point: Point, keys: string[]): Promise<SnowAnswer> {
  const days: SnowAnswer["days"] = {};
  try {
    for (const model of SNOW_MODELS) {
      const first = keys.findIndex((key) => !days[key]);
      if (first === -1) break;
      // Portée trop courte pour le premier jour qui manque : la demande serait perdue.
      if (first >= model.days) continue;
      const response = await get(snowUrl(base, point, model));
      const status = await refusal(response);
      if (status === "outside") continue;
      if (status) return { days, failed: true };
      const snow = parseSnow(await response.json());
      for (const key of keys) {
        if (!days[key] && snow?.days[key]) days[key] = { model: model.id, elevation: snow.elevation, members: snow.members, range: snow.days[key] };
      }
    }
    return { days, failed: false };
  } catch (error) {
    console.warn("Neige des scénarios impossible à lire", error);
    return { days, failed: true };
  }
}

/** Les scénarios d'ICON-EU sur un point, puis l'heure du calcul. `outside` : hors de la zone du modèle. */
export async function fetchEnsemble(point: Point, options: Omit<Options, "provider"> & { provider?: Providers["ensemble"] } = {}): Promise<EnsembleAnswer> {
  const { provider = configured.ensemble, fetcher = fetch, timeoutMs = 10_000, now = Date.now } = options;
  if (!provider.enabled) return { status: "failed" };
  const get = guarded(fetcher, timeoutMs);
  try {
    const response = await get(ensembleUrl(provider.url, point));
    const status = await refusal(response);
    if (status) return { status };
    const ensemble = parseEnsemble(await response.json());
    if (!ensemble) return { status: "failed" };
    const askedAt = now();
    const snow = await fetchSnow(get, provider.url, point, ensemble.days.map((day) => day.key));
    return { status: "ok", ensemble, snow, run: await fetchRun(get, ensembleMetaUrl(provider.url)), askedAt };
  } catch (error) {
    console.warn("Écart entre scénarios impossible à lire", error);
    return { status: "failed" };
  }
}
