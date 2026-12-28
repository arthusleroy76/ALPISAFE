/**
 * Relais des mesures de stations et des relevés à la main du SLF, côté serveur : leur interface n'est pas faite pour servir chaque
 * visiteur d'un site. La liste des stations est gardée une heure, la mesure de chaque station dix minutes.
 * Le SLF ne reçoit aucune coordonnée, AlpiSafe non plus : le navigateur choisit les stations proches et ne demande que leurs codes.
 */
import { parseStudyPlots, type Post } from "@/features/meteo-avalanches/meteo/logique/nivo";
import { parseSnowReading, parseSnowStations, SNOW_STATIONS_SHOWN, SNOW_WIND_STATIONS_SHOWN, type SnowReading, type SnowStation } from "@/features/meteo-avalanches/meteo/logique/snow";
import { providers } from "@/shared/providers";

export type StationsAnswer = { status: "ok"; stations: SnowStation[]; receivedAt: number } | { status: "failed" };
export type PostsAnswer = { status: "ok"; posts: Post[]; receivedAt: number } | { status: "failed" };
export type ReadingsAnswer = { status: "ok"; readings: SnowReading[]; receivedAt: number } | { status: "failed" } | { status: "invalid" };

const KEEP_STATIONS_MS = 60 * 60_000;
const KEEP_READING_MS = 10 * 60_000;
const RETRY_MS = 60_000;
/** Trois stations de neige et deux de vent. */
export const MAX_CODES = SNOW_STATIONS_SHOWN + SNOW_WIND_STATIONS_SHOWN;
/** La liste puis les mesures se suivent : deux délais de suite restent sous celui du navigateur. */
export const FETCH_TIMEOUT_MS = 8_000;
/** Le service n'accepte que 1, 3 ou 7 jours. La réponse (environ 116 Ko par station) est réduite ici à une hauteur par jour. */
const PERIOD_DAYS = 7;
const CODE = /^[A-Z0-9]{3,6}$/;

type Options = { base: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number; timeoutMs?: number };
type Kept<T> = { answer: Promise<T | null>; until: number };

export function createSnowRelay({ base, fetcher = fetch, now = Date.now, timeoutMs = FETCH_TIMEOUT_MS }: Options) {
  const off = base === "off";
  let stationsKept: Kept<{ stations: SnowStation[]; receivedAt: number }> | null = null;
  const readingsKept = new Map<string, Kept<SnowReading>>();
  let plotsKept: Kept<{ posts: Post[]; receivedAt: number }> | null = null;
  const plotsBase = base.replace(/\/imis$/, "/study-plot");

  const get = async (url: string) => {
    const response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
    return response.ok ? ((await response.json()) as unknown) : null;
  };
  /** Un échec n'est retenu qu'une minute et ne fait pas resservir une réponse plus ancienne. */
  const keep = <T>(ask: () => Promise<T | null>, ttl: number): Kept<T> => {
    const entry: Kept<T> = { answer: ask().catch((error) => { console.warn("Mesures de neige injoignables", error); return null; }), until: now() + ttl };
    void entry.answer.then((value) => { if (value === null) entry.until = now() + RETRY_MS; });
    return entry;
  };

  const stations = async (): Promise<StationsAnswer> => {
    if (off) return { status: "failed" };
    if (!stationsKept || now() >= stationsKept.until) {
      stationsKept = keep(async () => {
        const list = parseSnowStations(await get(`${base}/stations`));
        return list && list.length ? { stations: list, receivedAt: now() } : null;
      }, KEEP_STATIONS_MS);
    }
    const value = await stationsKept.answer;
    return value ? { status: "ok", ...value } : { status: "failed" };
  };

  const reading = (code: string): Promise<SnowReading | null> => {
    let entry = readingsKept.get(code);
    if (!entry || now() >= entry.until) {
      entry = keep(async () => parseSnowReading(await get(`${base}/station/${encodeURIComponent(code)}/measurements?period_in_days=${PERIOD_DAYS}`), code), KEEP_READING_MS);
      readingsKept.set(code, entry);
    }
    return entry.answer;
  };

  const readings = async (codes: string[]): Promise<ReadingsAnswer> => {
    if (off) return { status: "failed" };
    if (codes.length === 0 || codes.length > MAX_CODES || !codes.every((code) => CODE.test(code))) return { status: "invalid" };
    const known = await stations();
    if (known.status !== "ok") return { status: "failed" };
    if (!codes.every((code) => known.stations.some((s) => s.code === code))) return { status: "invalid" };
    // Une station qui ne répond pas ne fait pas tomber les autres : elle rend « aucune hauteur lue ».
    const values = await Promise.all(codes.map(async (code) => (await reading(code)) ?? { code, measuredAt: null, depth: null }));
    return { status: "ok", readings: values, receivedAt: now() };
  };

  /** Les relevés à la main de tous les sites tiennent en deux petites réponses : le navigateur choisit les siens. */
  const plots = async (): Promise<PostsAnswer> => {
    if (off) return { status: "failed" };
    if (!plotsKept || now() >= plotsKept.until) {
      plotsKept = keep(async () => {
        const [list, measurements] = await Promise.all([get(`${plotsBase}/stations`), get(`${plotsBase}/measurements`)]);
        const posts = parseStudyPlots(list, measurements);
        return posts && { posts, receivedAt: now() };
      }, KEEP_READING_MS);
    }
    const value = await plotsKept.answer;
    return value ? { status: "ok", ...value } : { status: "failed" };
  };

  return { stations, readings, plots };
}

export const readSnow = createSnowRelay({ base: providers.snowStations.enabled ? providers.snowStations.url : "off" });

const headers = { "cache-control": "no-store" };

/** Réponse à une demande du navigateur : liste sans paramètre, mesures avec `stations=A,B,C`. 400 si mal formée, 404 si coupé. */
export async function answerSnow(raw: string | null, relay: ReturnType<typeof createSnowRelay>, enabled: boolean) {
  if (!enabled) return { status: 404, body: { status: "failed" }, headers };
  const answer = raw === null ? await relay.stations() : await relay.readings(raw.split(","));
  return { status: answer.status === "ok" ? 200 : answer.status === "invalid" ? 400 : 502, body: answer, headers };
}
