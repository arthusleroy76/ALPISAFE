import { nearestPosts, NIVO_MAX_AGE_SECONDS, PLOT_MAX_AGE_SECONDS, PLOTS_SHOWN, POSTS_SHOWN, type NearPost, type Post } from "@/features/meteo-avalanches/meteo/logique/nivo";
import {
  describeSnowStation, distanceKm, nearestSnowStations, SNOW_CLIENT_TIMEOUT_MS, SNOW_MAX_KM, SNOW_STATIONS_SHOWN, SNOW_WIND_STATIONS_SHOWN,
  type SnowReading, type SnowStation, type SnowStationView,
} from "@/features/meteo-avalanches/meteo/logique/snow";
import {
  describeSwissStation, nearestSwissStations, parseSwissReading, type SwissStationView,
} from "@/features/meteo-avalanches/meteo/logique/meteosuisse";
import { describeTyrolStation, nearestTyrolStations, type TyrolStationView } from "@/features/meteo-avalanches/meteo/logique/tyrol";
import { describeAlpineStation, nearestAlpineStations, type AlpineStation, type AlpineStationView } from "@/features/meteo-avalanches/meteo/logique/alpine-stations";
import type { AlpineAnswer } from "@/features/meteo-avalanches/meteo/donnees/geosphere-server";
import type { TrentinoAnswer } from "@/features/meteo-avalanches/meteo/donnees/trentino-server";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { PostsAnswer, ReadingsAnswer, StationsAnswer } from "@/features/meteo-avalanches/meteo/donnees/snow-server";
import { coversPoint } from "@/features/meteo-avalanches/meteo/logique/station-coverage";
import { TRENTINO_MAX_CODES } from "@/features/meteo-avalanches/meteo/logique/trentino";
import type { TyrolAnswer } from "@/features/meteo-avalanches/meteo/donnees/tyrol-server";

export type AlpineSource = "geosphere" | "bolzano" | "piemonte" | "trentino";
export type AlpineGroup = { source: AlpineSource; snow: AlpineStationView[]; wind: AlpineStationView[] };
export type SnowSource = "stations" | "plots" | "france" | "meteoswiss" | "tyrol" | AlpineSource;
export type NearbySnow =
  | { status: "ok"; stations: SnowStationView[]; wind: SnowStationView[]; swiss: SwissStationView[]; plots: NearPost[]; french: NearPost[]; tyrol: TyrolStationView[]; tyrolWind: TyrolStationView[]; alpine: AlpineGroup[]; failed: SnowSource[]; askedAt: number }
  | { status: "none" }
  | { status: "failed" };

type Options = { fetcher?: (path: string, init?: RequestInit) => Promise<Response>; now?: () => number; slf?: boolean; france?: boolean; meteoSwiss?: string; tyrol?: boolean; alpine?: AlpineSource[] };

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

type Fetcher = NonNullable<Options["fetcher"]>;

async function askPosts(fetcher: Fetcher, path: string): Promise<Post[] | null> {
  const answer = await askRelay<Extract<PostsAnswer, { status: "ok" }>>(fetcher, path);
  return answer && Array.isArray(answer.posts) ? answer.posts : null;
}

/** La liste des stations, puis les seuls codes des plus proches : neige et vent. `null` : panne. */
async function askStations(fetcher: Fetcher, point: Point, now: () => number) {
  const list = await askRelay<Extract<StationsAnswer, { status: "ok" }>>(fetcher, "/api/neige/ch");
  if (!list || !Array.isArray(list.stations)) return null;
  const all = list.stations as SnowStation[];
  const snow = nearestSnowStations(all, point, SNOW_STATIONS_SHOWN);
  const wind = nearestSnowStations(all, point, SNOW_WIND_STATIONS_SHOWN, ["WIND"]);
  const near = [...snow, ...wind];
  if (near.length === 0) return { snow: [], wind: [] };
  const answer = await askRelay<Extract<ReadingsAnswer, { status: "ok" }>>(fetcher, `/api/neige/ch?stations=${near.map((n) => n.station.code).join(",")}`);
  if (!answer || !Array.isArray(answer.readings) || !answer.readings.every((r) => r && typeof r === "object" && typeof r.code === "string")) return null;
  const byCode = new Map<string, SnowReading>(answer.readings.map((r) => [r.code, r]));
  const at = now();
  const described = near.map((entry) => describeSnowStation(entry, byCode.get(entry.station.code) ?? null, at));
  return { snow: described.slice(0, snow.length), wind: described.slice(snow.length) };
}

/**
 * Lit directement chez data.geo.admin.ch le fichier des deux stations de MétéoSuisse les plus proches, choisies ici
 * dans la liste figée : le service voit leurs codes et l'adresse IP, jamais le point.
 */
async function askSwiss(fetcher: Fetcher, base: string, point: Point, now: () => number) {
  const { default: list } = await import("./meteosuisse-stations.json");
  const answers = await Promise.all(nearestSwissStations(list.stations, point).map(async (near) => {
    const code = near.station.code.toLowerCase();
    try {
      const response = await fetcher(`${base}/${code}/ogd-smn_${code}_t_now.csv`, {
        credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(SNOW_CLIENT_TIMEOUT_MS),
      });
      const reading = response.ok ? parseSwissReading(await response.text(), near.station.code) : null;
      return reading === null ? null : describeSwissStation(near, reading, now());
    } catch (error) {
      console.warn("Fichier de MétéoSuisse impossible à lire", error);
      return null;
    }
  }));
  const swiss = answers.filter((entry): entry is SwissStationView => entry !== null);
  return { swiss, failed: swiss.length < answers.length };
}

/** La liste entière du relais, sans rien envoyer du point : les stations proches sont choisies ici. `null` : panne. */
async function askTyrol(fetcher: Fetcher, point: Point, now: () => number) {
  const answer = await askRelay<Extract<TyrolAnswer, { status: "ok" }>>(fetcher, "/api/neige/at");
  if (!answer || !Array.isArray(answer.stations)) return null;
  const at = now();
  const near = nearestTyrolStations(answer.stations, point, at);
  return { snow: near.snow.map((entry) => describeTyrolStation(entry, at)), wind: near.wind.map((entry) => describeTyrolStation(entry, at)) };
}

const ALPINE_PATHS: Record<Exclude<AlpineSource, "trentino">, string> = { geosphere: "/api/neige/at-geosphere", bolzano: "/api/neige/it-bz", piemonte: "/api/neige/it-pie" };

type AlpineResult = { group: AlpineGroup; partial: boolean };

/** La liste entière d'un relais d'Autriche ou d'Italie, sans rien envoyer du point. `null` : panne. */
async function askAlpine(fetcher: Fetcher, source: AlpineSource, point: Point, now: () => number): Promise<AlpineResult | null> {
  if (source === "trentino") return askTrentino(fetcher, point, now);
  const answer = await askRelay<Extract<AlpineAnswer, { status: "ok" }>>(fetcher, ALPINE_PATHS[source]);
  if (!answer || !Array.isArray(answer.stations)) return null;
  return { group: describeAlpine(source, answer.stations, point, now()), partial: false };
}

/**
 * Meteotrentino se lit station par station : seuls les codes des plus proches partent, choisis dans la liste figée.
 * Une de plus que ce qui s'affiche, pour qu'une station muette n'en cache pas une à jour.
 */
async function askTrentino(fetcher: Fetcher, point: Point, now: () => number): Promise<AlpineResult | null> {
  const { default: list } = await import("./trentino-stations.json");
  const codes = list.stations
    .map((station) => ({ code: station.code, km: distanceKm(point, station) }))
    .filter((entry) => entry.km <= SNOW_MAX_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, TRENTINO_MAX_CODES)
    .map((entry) => entry.code);
  if (codes.length === 0) return { group: { source: "trentino", snow: [], wind: [] }, partial: false };
  const answer = await askRelay<Extract<TrentinoAnswer, { status: "ok" }>>(fetcher, `/api/neige/it-tn?stations=${codes.join(",")}`);
  if (!answer || !Array.isArray(answer.stations)) return null;
  return { group: describeAlpine("trentino", answer.stations, point, now()), partial: answer.partial === true };
}

function describeAlpine(source: AlpineSource, stations: AlpineStation[], point: Point, at: number): AlpineGroup {
  const near = nearestAlpineStations(stations, point, at);
  const describe = (entry: (typeof near.snow)[number]) => describeAlpineStation(entry, at, source === "piemonte");
  return { source, snow: near.snow.map(describe), wind: near.wind.map(describe) };
}

/**
 * Demande aux relais d'AlpiSafe les listes de stations et de relevés, choisit ici les plus proches du point :
 * le point choisi reste sur l'appareil. Une source en panne n'efface pas les autres.
 */
export async function fetchNearbySnow(point: Point, options: Options = {}): Promise<NearbySnow> {
  const { fetcher = fetch, now = Date.now, slf = true, france = true, meteoSwiss } = options;
  const tyrol = options.tyrol === true && coversPoint("tyrol", point);
  const alpine = (options.alpine ?? []).filter((source) => coversPoint(source, point));
  const [stations, plots, french, swiss, austria, others] = await Promise.all([
    slf ? askStations(fetcher, point, now) : undefined,
    slf ? askPosts(fetcher, "/api/neige/ch/releves") : undefined,
    france ? askPosts(fetcher, "/api/neige/fr") : undefined,
    meteoSwiss ? askSwiss(fetcher, meteoSwiss, point, now) : undefined,
    tyrol ? askTyrol(fetcher, point, now) : undefined,
    Promise.all(alpine.map((source) => askAlpine(fetcher, source, point, now))),
  ]);
  const failed: SnowSource[] = [];
  if (stations === null) failed.push("stations");
  if (plots === null) failed.push("plots");
  if (french === null) failed.push("france");
  if (swiss?.failed) failed.push("meteoswiss");
  if (austria === null) failed.push("tyrol");
  others.forEach((result, index) => { if (result === null || result.partial) failed.push(alpine[index]); });
  const at = now();
  const found = {
    stations: stations?.snow ?? [],
    wind: stations?.wind ?? [],
    swiss: swiss?.swiss ?? [],
    tyrol: austria?.snow ?? [],
    tyrolWind: austria?.wind ?? [],
    alpine: others.flatMap((result) => (result && result.group.snow.length + result.group.wind.length > 0 ? [result.group] : [])),
    plots: nearestPosts(plots ?? [], point, at, PLOT_MAX_AGE_SECONDS, PLOTS_SHOWN),
    french: nearestPosts(french ?? [], point, at, NIVO_MAX_AGE_SECONDS, POSTS_SHOWN),
  };
  if (Object.values(found).every((list) => list.length === 0)) return failed.length ? { status: "failed" } : { status: "none" };
  return { status: "ok", ...found, failed, askedAt: at };
}
