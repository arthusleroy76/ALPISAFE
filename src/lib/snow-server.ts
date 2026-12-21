/**
 * Relais des mesures de hauteur de neige du SLF, côté serveur : leur interface n'est pas faite pour servir chaque
 * visiteur d'un site. La liste des stations est gardée une heure, la mesure de chaque station dix minutes.
 * Le SLF ne reçoit aucune coordonnée, AlpiSafe non plus : le navigateur choisit les stations proches et ne demande que leurs codes.
 */
import { parseSnowReading, parseSnowStations, type SnowReading, type SnowStation } from "@/domain/weather/snow";
import { providers } from "@/providers";

export type StationsAnswer = { status: "ok"; stations: SnowStation[]; receivedAt: number } | { status: "failed" };
export type ReadingsAnswer = { status: "ok"; readings: SnowReading[]; receivedAt: number } | { status: "failed" };

const KEEP_STATIONS_MS = 60 * 60_000;
const KEEP_READING_MS = 10 * 60_000;
const RETRY_MS = 60_000;
export const MAX_CODES = 3;

type Options = { base: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };
type Kept<T> = { answer: Promise<T | null>; until: number };

export function createSnowRelay({ base, fetcher = fetch, now = Date.now }: Options) {
  const off = base === "off";
  let stationsKept: Kept<{ stations: SnowStation[]; receivedAt: number }> | null = null;
  const readingsKept = new Map<string, Kept<SnowReading>>();

  const get = async (url: string) => {
    const response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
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
      entry = keep(async () => parseSnowReading(await get(`${base}/station/${encodeURIComponent(code)}/measurements?period_in_days=1`), code), KEEP_READING_MS);
      readingsKept.set(code, entry);
    }
    return entry.answer;
  };

  const readings = async (codes: string[]): Promise<ReadingsAnswer> => {
    if (off || codes.length === 0 || codes.length > MAX_CODES) return { status: "failed" };
    const known = await stations();
    if (known.status !== "ok" || !codes.every((code) => known.stations.some((s) => s.code === code))) return { status: "failed" };
    const values = await Promise.all(codes.map(reading));
    if (values.some((value) => value === null)) return { status: "failed" };
    return { status: "ok", readings: values as SnowReading[], receivedAt: now() };
  };

  return { stations, readings };
}

export const readSnow = createSnowRelay({ base: providers.snowStations.enabled ? providers.snowStations.url : "off" });
