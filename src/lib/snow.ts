import { describeSnowStation, nearestSnowStations, SNOW_CLIENT_TIMEOUT_MS, type SnowReading, type SnowStation, type SnowStationView } from "@/domain/weather/snow";
import type { Point } from "@/domain/weather/forecast";
import type { ReadingsAnswer, StationsAnswer } from "@/lib/snow-server";

export type NearbySnow = { status: "ok"; stations: SnowStationView[]; askedAt: number } | { status: "none" } | { status: "failed" };

type Options = { fetcher?: (path: string, init?: RequestInit) => Promise<Response>; now?: () => number };

async function askRelay<T>(fetcher: NonNullable<Options["fetcher"]>, path: string): Promise<T | null> {
  try {
    const response = await fetcher(path, { credentials: "same-origin", signal: AbortSignal.timeout(SNOW_CLIENT_TIMEOUT_MS) });
    const body = (await response.json()) as { status?: unknown } | null;
    return response.ok && body?.status === "ok" ? (body as T) : null;
  } catch (error) {
    console.warn("Mesures de neige impossibles à demander", error);
    return null;
  }
}

/**
 * Demande au relais d'AlpiSafe la liste des stations de neige, choisit ici les plus proches du point, puis ne demande que leurs codes :
 * le point choisi reste sur l'appareil.
 */
export async function fetchNearbySnow(point: Point, options: Options = {}): Promise<NearbySnow> {
  const { fetcher = fetch, now = Date.now } = options;
  const list = await askRelay<Extract<StationsAnswer, { status: "ok" }>>(fetcher, "/api/neige/ch");
  if (!list || !Array.isArray(list.stations)) return { status: "failed" };
  const near = nearestSnowStations(list.stations as SnowStation[], point);
  if (near.length === 0) return { status: "none" };
  const answer = await askRelay<Extract<ReadingsAnswer, { status: "ok" }>>(fetcher, `/api/neige/ch?stations=${near.map((n) => n.station.code).join(",")}`);
  if (!answer || !Array.isArray(answer.readings) || !answer.readings.every((r) => r && typeof r === "object" && typeof r.code === "string")) return { status: "failed" };
  const byCode = new Map<string, SnowReading>(answer.readings.map((reading) => [reading.code, reading]));
  const askedAt = now();
  return { status: "ok", askedAt, stations: near.map((entry) => describeSnowStation(entry, byCode.get(entry.station.code) ?? null, askedAt)) };
}
