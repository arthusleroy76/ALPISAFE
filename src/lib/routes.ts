import type { RouteActivity, RouteDetails, RouteSummary } from "@/domain/routes/c2c";
import { areaAround, type Bbox } from "@/domain/routes/geo";
import { osmSearches, overpassListQuery, overpassRouteQuery, overpassTimedOut, overpassUrl, parseOverpassList, parseOverpassRoute } from "@/domain/routes/osm";
import { routesNear, type NearRoute } from "@/domain/routes/routes";
import { providers as configured, type Providers } from "@/providers";

type Source = "c2c" | "osm";
export type RoutesList = { routes: NearRoute[]; missing: Source[]; busy: Source[]; askedAt: number };
export type RouteSheet = { status: "ok"; route: RouteDetails & { cut?: boolean; gaps?: boolean } } | { status: "failed" | "busy" };
/** Itinéraires camptocamp cherchés par leur nom. */
export type RouteNameSearch = { status: "ok"; routes: RouteSummary[] } | { status: "failed" | "busy" };

type Options = {
  provider?: Providers["routes"];
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
  timeoutMs?: number;
};
type Answer<T> = { status: "ok"; value: T } | { status: "busy" | "failed" };

const RELAY = "/api/itineraires/c2c";
/** Overpass dit « trop de demandes » par ces codes. */
const OVERLOADED = new Set([429, 502, 503, 504]);
/** Au millième de degré, vers l'extérieur : des recherches voisines tombent sur les mêmes réponses gardées. */
const thousandth = (bbox: Bbox): Bbox => {
  const round = (value: number, how: (n: number) => number) => Number((how(Number((value * 1000).toFixed(6))) / 1000).toFixed(3));
  const [west, south, east, north] = bbox;
  return [round(west, Math.floor), round(south, Math.floor), round(east, Math.ceil), round(north, Math.ceil)];
};

/**
 * File d'une demande à la fois : Overpass refuse les demandes simultanées, même quand le tableau est refermé puis rouvert.
 * Ce que plus personne n'attend (`wanted` faux à son tour) n'est pas demandé et vaut `null`.
 */
export function createQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>, wanted: () => boolean): Promise<T | null> => {
    const next = tail.then(() => (wanted() ? task() : null));
    tail = next.catch(() => undefined);
    return next;
  };
}

/** Deux sources : camptocamp par le relais du serveur, OpenStreetMap par Overpass. Gardé le temps de la page, sauf les échecs. */
export function createRoutes({ provider = configured.routes, fetcher = fetch, now = Date.now, timeoutMs }: Options = {}) {
  const known = new Map<string, unknown>();
  const ask = async <T>(url: string, limitMs: number, label: string, read: (response: Response) => Promise<Answer<T>>): Promise<Answer<T>> => {
    const kept = known.get(url);
    if (kept !== undefined) return { status: "ok", value: kept as T };
    try {
      // Le relais est sur le même site : ses cookies seulement (la protection d'accès de Vercel en dépend). Overpass : aucun.
      const credentials: RequestCredentials = url.startsWith("/") ? "same-origin" : "omit";
      const response = await fetcher(url, { credentials, signal: AbortSignal.timeout(timeoutMs ?? limitMs) });
      const answer = await read(response);
      if (answer.status === "ok") known.set(url, answer.value);
      else console.warn(`Réponse de ${label} inutilisable`, answer.status, response.status);
      return answer;
    } catch (error) {
      console.warn(`${label} injoignable`, error);
      return { status: "failed" };
    }
  };
  /** Réponse du relais : son état est dans le corps, quel que soit le code HTTP. */
  const relay = <T>(url: string, pick: (body: Record<string, unknown>) => T | null) =>
    ask<T>(url, 20_000, "le relais camptocamp", async (response) => {
      const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      if (body?.status === "busy") return { status: "busy" };
      const value = body?.status === "ok" ? pick(body) : null;
      return value === null ? { status: "failed" } : { status: "ok", value };
    });
  /** Hors délai, Overpass répond 200 avec une `remark` : occupé, comme un 429, et jamais gardé. */
  const overpass = <T>(url: string, wanted: "relation" | "way", parse: (json: unknown) => T | null) =>
    ask<T>(url, 30_000, "Overpass", async (response) => {
      if (OVERLOADED.has(response.status)) return { status: "busy" };
      if (!response.ok) return { status: "failed" };
      const json = await response.json().catch(() => null);
      if (overpassTimedOut(json, wanted)) return { status: "busy" };
      const value = parse(json);
      return value === null ? { status: "failed" } : { status: "ok", value };
    });
  const relayUrl = (params: Record<string, string>) => `${RELAY}?${new URLSearchParams(params)}`;

  return {
    async list(center: { lat: number; lng: number }, activity: RouteActivity | ""): Promise<RoutesList> {
      const bbox = thousandth(areaAround(center).bbox);
      const wanted: Source[] = [];
      if (provider.c2c.enabled) wanted.push("c2c");
      if (provider.osm.enabled && osmSearches(activity)) wanted.push("osm");
      const answers = await Promise.all(
        wanted.map((source) =>
          source === "c2c"
            ? relay(relayUrl({ bbox: bbox.join(","), activity }), (body) => (Array.isArray(body.routes) ? (body.routes as RouteSummary[]) : null))
            : overpass(overpassUrl(provider.osm.url, overpassListQuery(bbox, activity)), "relation", parseOverpassList),
        ),
      );
      const lists: RouteSummary[][] = [];
      const missing: Source[] = [];
      const busy: Source[] = [];
      wanted.forEach((source, index) => {
        const answer = answers[index];
        if (answer.status === "ok") lists.push(answer.value);
        else (answer.status === "busy" ? busy : missing).push(source);
      });
      return { routes: routesNear(lists, center), missing, busy, askedAt: now() };
    },
    /** Itinéraires camptocamp dont le nom correspond au texte, par le relais : jamais OpenStreetMap, jamais sans que la personne l'ait demandé. */
    async search(query: string, activity: RouteActivity | ""): Promise<RouteNameSearch> {
      if (!provider.c2c.enabled) return { status: "failed" };
      const answer = await relay(relayUrl({ q: query, activity }), (body) => (Array.isArray(body.routes) ? (body.routes as RouteSummary[]) : null));
      return answer.status === "ok" ? { status: "ok", routes: answer.value } : { status: answer.status };
    },
    async details(summary: RouteSummary, area: { bbox: Bbox }): Promise<RouteSheet> {
      const answer =
        summary.source === "c2c"
          ? await relay(relayUrl({ id: String(summary.id) }), (body) => (body.route ? (body.route as RouteDetails) : null))
          : await (() => {
              const bbox = thousandth(area.bbox);
              return overpass(overpassUrl(provider.osm.url, overpassRouteQuery(summary.id, bbox)), "way", (json) => parseOverpassRoute(json, bbox));
            })();
      return answer.status === "ok" ? { status: "ok", route: answer.value } : { status: answer.status };
    },
  };
}
