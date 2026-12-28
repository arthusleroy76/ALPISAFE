/**
 * Relais d'Overpass, côté serveur. Une instance publique ne renvoie pas d'en-tête CORS quand elle refuse
 * ou sature (406, 502) : le navigateur n'y voyait qu'un échec réseau. Le serveur la lit à sa place,
 * et passe à l'instance suivante quand elle ne répond pas.
 * Il ne relaie jamais une requête libre : il reçoit un type de recherche et ses paramètres, puis écrit lui-même la requête.
 * Aucune coordonnée reçue n'est journalisée ni gardée au-delà de la réponse mise en cache.
 */
import { isRouteActivity, type RouteActivity } from "@/features/itineraires/logique/c2c";
import { askedRoutesArea, type Bbox } from "@/shared/geo/geo";
import { osmSearches, osmWanted, overpassListQuery, overpassRouteQuery, overpassTimedOut } from "@/features/itineraires/logique/osm";
import { object, text } from "@/shared/validation/read";
import { openingQuery } from "@/features/refuges/logique/opening";
import { parkingQuery } from "@/features/parkings/logique/parkings";
import { stopsQuery } from "@/features/parkings/logique/stops";
import { skiQuery } from "@/features/domaines-skiables/logique/areas";
import { colsQuery } from "@/features/routes-et-cols/logique/osm-cols";
import { providers } from "@/shared/providers";
import { siteConfig } from "@/shared/seo/site";

export type OsmRequest =
  | { kind: "routes"; bbox: Bbox; activity: RouteActivity | ""; id?: number; way?: boolean }
  | { kind: "ski"; bbox: Bbox }
  | { kind: "parkings"; lat: number; lng: number }
  | { kind: "stops"; lat: number; lng: number }
  | { kind: "refuge-opening"; lat: number; lng: number }
  | { kind: "cols"; lat: number; lng: number };
export type OsmAnswer = { status: "ok"; data: unknown } | { status: "busy" } | { status: "failed" };

/** Durée de garde des réponses réussies, en secondes : plus longue pour ce qui change peu. */
export const KEEP_SECONDS: Record<OsmRequest["kind"], number> = { routes: 600, ski: 900, parkings: 900, stops: 900, "refuge-opening": 900, cols: 900 };
const OVERLOADED = new Set([429, 502, 503, 504]);
const RETRY_AFTER_MS = 2_000;
/** Le tout reste sous `maxDuration` de la route, et sous l'attente du navigateur. */
const TOTAL_MS = 40_000;
const ATTEMPT_MS = 18_000;
/** La recherche des cols rend environ 200 Ko dans les Alpes : 24 s mesurées le 28/12/2026. */
const COLS_ATTEMPT_MS = 30_000;
/** Une zone déjà dite vide par une instance ne justifie pas la même attente. */
const CONFIRM_MS = 8_000;
const MAX_KEPT = 300;

const coordinate = (value: string | null, limit: number): number | null => {
  if (value === null || value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
};

/** Paramètres de l'adresse vers une demande connue ; `null` pour tout ce qui sort des bornes. */
export function overpassRequest(asked: URLSearchParams): OsmRequest | null {
  const kind = asked.get("kind");
  if (kind === "routes" || kind === "ski") {
    const bbox = askedRoutesArea(asked.get("bbox"));
    if (!bbox) return null;
    if (kind === "ski") return { kind, bbox };
    const activity = asked.get("activity") ?? "";
    if (activity !== "" && !isRouteActivity(activity)) return null;
    if (!osmSearches(activity)) return null;
    const id = asked.get("id");
    if (id === null) return { kind, bbox, activity };
    if (!/^[1-9]\d{0,11}$/.test(id)) return null;
    return { kind, bbox, activity, id: Number(id), ...(asked.get("element") === "way" ? { way: true } : {}) };
  }
  if (kind === "parkings" || kind === "stops" || kind === "refuge-opening" || kind === "cols") {
    const lat = coordinate(asked.get("lat"), 90);
    const lng = coordinate(asked.get("lng"), 180);
    return lat === null || lng === null ? null : { kind, lat, lng };
  }
  return null;
}

export function overpassQuery(request: OsmRequest): string {
  switch (request.kind) {
    case "routes": return request.id === undefined ? overpassListQuery(request.bbox, request.activity) : overpassRouteQuery(request.id, request.bbox, request.way);
    case "ski": return skiQuery(request.bbox);
    case "parkings": return parkingQuery(request);
    case "stops": return stopsQuery(request);
    case "refuge-opening": return openingQuery(request);
    case "cols": return colsQuery(request);
  }
}

/** Overpass hors délai répond 200 avec une `remark` : une liste tronquée n'est pas une zone vide. */
function timedOut(request: OsmRequest, json: unknown): boolean {
  if (request.kind === "routes") return overpassTimedOut(json, request.id === undefined ? osmWanted(request.activity) : "way");
  if (request.kind === "ski") return overpassTimedOut(json, "way");
  return text(object(json).remark) !== "";
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
type Options = { url: string; fallbacks?: string[]; userAgent: string; referer: string; fetcher?: Fetcher; now?: () => number; wait?: (ms: number) => Promise<void> };
/** `overloaded` : à réessayer après une pause. `slow` : requête abandonnée par Overpass, inutile de la redemander au même. */
type Attempt = { status: "ok" | "empty"; data: unknown } | { status: "overloaded" | "slow" | "failed" };

export function createOsmSource({ url, fallbacks = [], userAgent, referer, fetcher = fetch, now = Date.now, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }: Options) {
  const kept = new Map<string, { answer: Promise<OsmAnswer>; until: number }>();

  const attempt = async (instance: string, request: OsmRequest, timeout: number): Promise<Attempt> => {
    // Ni l'adresse complète ni le message d'erreur dans le journal : ils peuvent porter des coordonnées.
    const failed = (reason: string | number): Attempt => {
      console.warn("Overpass inutilisable", new URL(instance).hostname, request.kind, reason);
      return { status: "failed" };
    };
    try {
      const response = await fetcher(instance, {
        method: "POST",
        headers: { "user-agent": userAgent, referer, accept: "*/*" },
        body: new URLSearchParams({ data: overpassQuery(request) }),
        cache: "no-store",
        signal: AbortSignal.timeout(timeout),
      });
      if (OVERLOADED.has(response.status)) return { status: "overloaded" };
      if (!response.ok) return failed(response.status);
      const data: unknown = await response.json().catch(() => null);
      const { elements, osm3s } = object(data);
      if (!Array.isArray(elements)) return failed("réponse illisible");
      if (timedOut(request, data)) return { status: "slow" };
      if (elements.length) return { status: "ok", data };
      // Une instance à la base vide répond aussi une liste vide : sans date de données, ce n'est pas une zone vide.
      return text(object(osm3s).timestamp_osm_base) ? { status: "empty", data } : failed("base sans date");
    } catch (error) {
      return failed(error instanceof Error ? error.name : "erreur");
    }
  };

  /** Les instances dans l'ordre ; puis, après une pause, un second essai de celles qui étaient surchargées. */
  const fetchInTurn = async (request: OsmRequest): Promise<OsmAnswer> => {
    const deadline = now() + TOTAL_MS;
    let empty: OsmAnswer | undefined;
    let busy = false;
    let instances = [url, ...fallbacks];
    for (let round = 0; round < 2 && instances.length; round++) {
      if (round === 1) await wait(RETRY_AFTER_MS);
      const overloaded: string[] = [];
      for (const instance of instances) {
        const left = deadline - now();
        if (left <= 0) break;
        const got = await attempt(instance, request, Math.min(left, empty ? CONFIRM_MS : request.kind === "cols" ? COLS_ATTEMPT_MS : ATTEMPT_MS));
        if (got.status === "ok") return { status: "ok", data: got.data };
        if (got.status === "empty") {
          if (empty) return empty;
          empty = { status: "ok", data: got.data };
        }
        if (got.status === "overloaded") overloaded.push(instance);
        if (got.status === "overloaded" || got.status === "slow") busy = true;
      }
      if (empty) return empty;
      instances = overloaded;
    }
    return { status: busy ? "busy" : "failed" };
  };

  return {
    /** Garde une réponse réussie ; une demande en cours est partagée, une erreur n'est jamais gardée. */
    ask(request: OsmRequest): Promise<OsmAnswer> {
      if (url === "off") return Promise.resolve({ status: "failed" });
      const time = now();
      for (const [key, entry] of kept) if (time >= entry.until) kept.delete(key);
      const key = overpassQuery(request);
      const known = kept.get(key);
      if (known) return known.answer;
      const entry = { answer: fetchInTurn(request), until: time + KEEP_SECONDS[request.kind] * 1000 };
      kept.set(key, entry);
      while (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value as string);
      void entry.answer.then((answer) => { if (answer.status !== "ok" && kept.get(key) === entry) kept.delete(key); });
      return entry.answer;
    },
  };
}

const { url, fallbacks } = providers.routes.osm;
export const osmSource = createOsmSource({ url, fallbacks, userAgent: `AlpiSafe (+${siteConfig.url})`, referer: siteConfig.url });
