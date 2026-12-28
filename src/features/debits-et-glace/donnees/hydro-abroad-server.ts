/**
 * Relais des stations de Suisse, d'Autriche et de la province de Bolzano, côté serveur, gardés dix minutes. LINDAS et
 * Bolzano ne reçoivent aucune coordonnée ; le service autrichien reçoit un rectangle autour du point arrondi à environ 1 km.
 */
import { isNear, type Country } from "@/features/debits-et-glace/logique/countries";
import { HYDRO_RADIUS_KM, relayPoint, type AbroadStation, type HydroAnswer } from "@/features/debits-et-glace/logique/hydro";
import { LINDAS_QUERY, parseBmluk, parseBolzanoWater, parseLindas, stationsAround } from "@/features/debits-et-glace/logique/hydro-abroad";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { providers } from "@/shared/providers";

const KEEP_MS = 10 * 60_000;
const RETRY_MS = 60_000;
const DIRECTORY_KEEP_MS = 24 * 3600_000;
const FETCH_TIMEOUT_MS = 12_000;
const MAX_KEPT = 200;
/** Un peu plus que le rayon de 15 km : le rectangle entoure aussi le point avant son arrondi. */
const BOX_KM = 16;

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
type Options = { url: string; fetcher?: Fetcher; now?: () => number };
type Loaded = { status: "ok"; stations: AbroadStation[]; receivedAt: number } | { status: "failed" };

async function getJson(fetcher: Fetcher, url: string, accept = "application/json"): Promise<unknown> {
  const response = await fetcher(url, { cache: "no-store", headers: { accept }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  return response.ok ? response.json() : null;
}

/** Une demande à la fois, gardée `KEEP_MS` ; `retryMs` : durée pendant laquelle un échec est retenu. */
function kept(load: () => Promise<AbroadStation[] | null>, now: () => number, retryMs: number) {
  let entry: { answer: Promise<Loaded>; until: number } | null = null;
  return (): Promise<Loaded> => {
    if (!entry || now() >= entry.until) {
      const answer = load()
        .then((stations): Loaded => (stations ? { status: "ok", stations, receivedAt: now() } : { status: "failed" }))
        .catch((error): Loaded => { console.warn("Stations de cours d'eau injoignables", error); return { status: "failed" }; });
      const fresh = { answer, until: now() + KEEP_MS };
      void answer.then((loaded) => { if (loaded.status === "failed") fresh.until = now() + retryMs; });
      entry = fresh;
    }
    return entry.answer;
  };
}

function relay(country: Country, url: string, now: () => number, load: (point: Point) => Promise<Loaded>) {
  const read = async (raw: Point): Promise<HydroAnswer> => {
    if (url === "off") return { status: "failed" };
    if (!isNear(country, raw)) return { status: "out" };
    const point = relayPoint(raw);
    const loaded = await load(point);
    if (loaded.status === "failed") return loaded;
    const stations = stationsAround(point, loaded.stations, now() / 1000);
    return stations.length ? { status: "ok", stations, radiusKm: HYDRO_RADIUS_KM, receivedAt: loaded.receivedAt } : { status: "none", radiusKm: HYDRO_RADIUS_KM };
  };
  return { read };
}

/** Une requête nationale pour tout le monde : LINDAS n'est pas appelé plus d'une fois toutes les dix minutes, échec compris. */
export function createSwissRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  const all = kept(async () => parseLindas(await getJson(fetcher, `${url}?query=${encodeURIComponent(LINDAS_QUERY)}`, "application/sparql-results+json")), now, KEEP_MS);
  return relay("ch", url, now, all);
}

export function createAustriaRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  const boxes = new Map<string, () => Promise<Loaded>>();
  const load = ({ lat, lng }: Point) => {
    const key = `${lat},${lng}`;
    let box = boxes.get(key);
    if (!box) {
      const dLat = BOX_KM / 111.2;
      const dLng = dLat / Math.cos((lat * Math.PI) / 180);
      const bbox = [lng - dLng, lat - dLat, lng + dLng, lat + dLat].map((edge) => edge.toFixed(6)).join(",");
      const address = `${url}/collections/i000501:pegel_aktuell/items?${new URLSearchParams({ f: "application/geo+json", bbox, limit: "200" })}`;
      box = kept(async () => parseBmluk(await getJson(fetcher, address, "application/geo+json")), now, RETRY_MS);
      if (boxes.size >= MAX_KEPT) boxes.delete(boxes.keys().next().value as string);
      boxes.set(key, box);
    }
    return box();
  };
  return relay("at", url, now, load);
}

export function createBolzanoWaterRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  let directory: { body: Promise<unknown>; until: number } | null = null;
  const stationList = async () => {
    if (!directory || now() >= directory.until) directory = { body: getJson(fetcher, `${url}/stations`), until: now() + DIRECTORY_KEEP_MS };
    const current = directory;
    const body = await current.body.catch(() => null);
    // Un 200 sans liste (page de maintenance) ne se garde pas un jour.
    if (!Array.isArray((body as { features?: unknown } | null)?.features)) current.until = now() + RETRY_MS;
    return body;
  };
  const all = kept(async () => {
    const [stations, sensors] = await Promise.all([stationList(), getJson(fetcher, `${url}/sensors`)]);
    return parseBolzanoWater(stations, sensors);
  }, now, RETRY_MS);
  return relay("it-bz", url, now, all);
}

const addressOf = ({ enabled, url }: { enabled: boolean; url: string }) => (enabled ? url : "off");
export const readSwissHydro = createSwissRelay({ url: addressOf(providers.hydroCh) });
export const readAustriaHydro = createAustriaRelay({ url: addressOf(providers.hydroAt) });
export const readBolzanoHydro = createBolzanoWaterRelay({ url: addressOf(providers.bolzano) });
