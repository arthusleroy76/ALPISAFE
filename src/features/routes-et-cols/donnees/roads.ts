/** Cinq sources, chacune seule : la panne de l'une n'efface pas les autres. */
import { parseBolzano, bolzanoUrl } from "@/features/routes-et-cols/logique/bolzano";
import { closuresUrl, parseClosures, type Closures } from "@/features/routes-et-cols/logique/ign";
import { findAreas } from "@/features/preparation-sorties/donnees/elsewhere-contour";
import type { NavarreAnswer } from "@/features/routes-et-cols/donnees/navarre-server";
import { outsideFrance, parseCols, type Cols } from "@/features/routes-et-cols/logique/osm-cols";
import { sectorsFor, type LatLng, type RoadEvent } from "@/features/routes-et-cols/logique/events";
import type { BisonAnswer } from "@/features/routes-et-cols/donnees/bison-server";
import { providers as configured } from "@/shared/providers";
import { object } from "@/shared/validation/read";

type Failed = { status: "failed" };
/** `null` : source non demandée (hors secteur ou coupée). */
export type Roads = {
  bison: BisonAnswer | null;
  ign: ({ status: "ok" } & Closures) | Failed | null;
  bolzano: { status: "ok"; events: RoadEvent[] } | Failed | null;
  navarre: Exclude<NavarreAnswer, { status: "off" }> | null;
  osm: ({ status: "ok" } & Cols) | Failed | { status: "busy" } | null;
};

type Source = { enabled: boolean; url: string };
type Options = {
  providers?: { bison: Source; ign: Source; bolzano: Source; osm: { enabled: boolean } };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
};

/** Au-dessus des 40 s du relais Overpass. */
const TIMEOUT_MS = 45_000;
const failed: Failed = { status: "failed" };

export function createRoads({ providers = { bison: configured.bisonFute, ign: configured.ignRoads, bolzano: configured.bolzanoRoads, osm: configured.routes.osm }, fetcher = fetch, now = Date.now }: Options = {}) {
  /** `null` : pas de réponse lisible. */
  const json = async (url: string): Promise<unknown> => {
    try {
      const response = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      return response.ok ? await response.json() : null;
    } catch (error) {
      console.warn("Source routière injoignable", error);
      return null;
    }
  };

  const bison = async (): Promise<BisonAnswer> => {
    const body = object(await json("/api/routes/bison"));
    return body.status === "ok" && Array.isArray(body.events) && typeof body.publishedAt === "number" ? (body as BisonAnswer) : failed;
  };
  const ign = async (from: LatLng): Promise<NonNullable<Roads["ign"]>> => {
    const closures = parseClosures(await json(closuresUrl(providers.ign.url, from)), from);
    return closures ? { status: "ok", ...closures } : failed;
  };
  const bolzano = async (): Promise<NonNullable<Roads["bolzano"]>> => {
    const events = parseBolzano(await json(bolzanoUrl(providers.bolzano.url, now())), now());
    return events ? { status: "ok", events } : failed;
  };

  /** La coupure est décidée au serveur : `off` se lit comme une source absente. */
  const navarre = async (): Promise<Roads["navarre"]> => {
    const body = object(await json("/api/routes/navarre"));
    if (body.status === "off") return null;
    return body.status === "ok" && Array.isArray(body.events) ? (body as Roads["navarre"]) : failed;
  };
  const osm = async ({ lat, lng }: LatLng): Promise<NonNullable<Roads["osm"]>> => {
    const address = `/api/osm?${new URLSearchParams({ kind: "cols", lat: lat.toFixed(2), lng: lng.toFixed(2) })}`;
    try {
      const response = await fetcher(address, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      const body = object(await response.json());
      if (body.status === "busy") return { status: "busy" };
      const cols = body.status === "ok" ? parseCols(body.data, { lat, lng }) : null;
      if (!cols) return failed;
      return { status: "ok", ...cols, list: outsideFrance(cols.list, await findAreas(cols.list.map((entry) => entry.point))) };
    } catch (error) {
      console.warn("OpenStreetMap injoignable", error);
      return failed;
    }
  };

  const find = async (from: LatLng): Promise<Roads> => {
    const sectors = sectorsFor(from);
    const [fromBison, fromIgn, fromBolzano, fromNavarre, fromOsm] = await Promise.all([
      sectors.france && providers.bison.enabled ? bison() : null,
      sectors.france && providers.ign.enabled ? ign(from) : null,
      sectors.bolzano && providers.bolzano.enabled ? bolzano() : null,
      sectors.navarre ? navarre() : null,
      sectors.osm && providers.osm.enabled ? osm(from) : null,
    ]);
    return { bison: fromBison, ign: fromIgn, bolzano: fromBolzano, navarre: fromNavarre, osm: fromOsm };
  };
  return { find };
}
