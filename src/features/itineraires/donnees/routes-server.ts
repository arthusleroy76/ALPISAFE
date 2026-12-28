/**
 * Relais de camptocamp, côté serveur. Son API refuse toute demande portant un en-tête `Origin` étranger
 * (400 « not allowed ») : un navigateur ne peut donc pas l'interroger, le serveur le fait pour lui, sans `Origin`.
 * Une réponse est gardée une heure, et 30 demandes au plus partent par minute.
 */
import {
  c2cHistoryUrl, c2cLicenceKnown, c2cListUrl, c2cSearchUrl, historyLang, c2cRouteUrl, c2cListCut, parseC2cList, parseC2cRoute, type RouteDetails, type RouteSummary,
} from "@/features/itineraires/logique/c2c";
import type { Bbox } from "@/shared/geo/geo";
import { c2cWaypointsUrl, c2cWaypointUrl, parseC2cWaypoint, parseC2cWaypoints, type Waypoint, type WaypointDetails } from "@/features/itineraires/logique/waypoints";
import type { RouteActivity } from "@/features/itineraires/logique/c2c";
import { providers } from "@/shared/providers";

const KEEP_MS = 60 * 60_000;
const WINDOW_MS = 60_000;
/** Demandes envoyées à camptocamp par minute et par serveur : on reste un invité discret. */
const PER_WINDOW = 30;

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
type Options = { url: string; userAgent: string; fetcher?: Fetcher; now?: () => number };
type Failure = { status: "busy" } | { status: "failed" };
/** `cut` : camptocamp en a plus que ce qu’il a rendu. */
export type C2cList = { status: "ok"; routes: RouteSummary[]; cut?: true } | Failure;
export type C2cRoute = { status: "ok"; route: RouteDetails } | Failure;

export type C2cPoints = { status: "ok"; points: Waypoint[]; truncated: boolean } | Failure;
export type C2cPoint = { status: "ok"; point: WaypointDetails } | Failure;

export function createC2cSource({ url, userAgent, fetcher = fetch, now = Date.now }: Options) {
  const kept = new Map<string, { answer: Promise<unknown>; until: number }>();
  let sent: number[] = [];

  /** Une demande, sans `Origin`. `null` : échec ou réponse qui n'est pas du JSON. */
  const get = async (address: string): Promise<unknown> => {
    const response = await fetcher(address, {
      headers: { "user-agent": userAgent, accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`camptocamp ${response.status}`);
    return response.json();
  };

  /** Garde la réponse une heure ; une demande en cours est partagée, un échec n'est pas gardé. */
  const keep = <T extends { status: string }>(key: string, calls: number, make: () => Promise<T>): Promise<T | { status: "busy" }> => {
    const time = now();
    for (const [known, entry] of kept) if (time >= entry.until) kept.delete(known);
    const known = kept.get(key);
    if (known) return known.answer as Promise<T>;
    sent = sent.filter((at) => time - at < WINDOW_MS);
    if (sent.length + calls > PER_WINDOW) return Promise.resolve({ status: "busy" });
    for (let i = 0; i < calls; i++) sent.push(time);
    const entry = { answer: make(), until: time + KEEP_MS };
    kept.set(key, entry);
    void entry.answer.then((answer) => { if ((answer as T).status !== "ok" && kept.get(key) === entry) kept.delete(key); });
    return entry.answer as Promise<T>;
  };

  return {
    list(area: Bbox, activity: RouteActivity | ""): Promise<C2cList> {
      if (url === "off") return Promise.resolve({ status: "failed" });
      const address = c2cListUrl(url, area, activity);
      return keep<C2cList>(address, 1, async () => {
        try {
          const json = await get(address);
          const routes = parseC2cList(json, activity);
          if (routes) return { status: "ok", routes, ...(c2cListCut(json) ? { cut: true as const } : {}) };
          console.warn("Liste camptocamp illisible");
        } catch (error) {
          console.warn("camptocamp injoignable", error);
        }
        return { status: "failed" };
      });
    },
    /** Itinéraires cherchés par leur nom, depuis la recherche de lieux. */
    search(query: string, activity: RouteActivity | ""): Promise<C2cList> {
      if (url === "off") return Promise.resolve({ status: "failed" });
      const address = c2cSearchUrl(url, query, activity);
      return keep<C2cList>(address, 1, async () => {
        try {
          const routes = parseC2cList(await get(address), activity);
          if (routes) return { status: "ok", routes };
          console.warn("Recherche camptocamp illisible");
        } catch (error) {
          console.warn("camptocamp injoignable", error);
        }
        return { status: "failed" };
      });
    },
    points(area: Bbox): Promise<C2cPoints> {
      if (url === "off") return Promise.resolve({ status: "failed" });
      const address = c2cWaypointsUrl(url, area);
      return keep<C2cPoints>(address, 1, async () => {
        try {
          const list = parseC2cWaypoints(await get(address));
          if (list) return { status: "ok", ...list };
          console.warn("Points de passage camptocamp illisibles");
        } catch (error) {
          console.warn("camptocamp injoignable", error);
        }
        return { status: "failed" };
      });
    },
    point(id: number): Promise<C2cPoint> {
      if (url === "off") return Promise.resolve({ status: "failed" });
      return keep<C2cPoint>(c2cWaypointUrl(url, id), 2, async () => {
        try {
          const document = await get(c2cWaypointUrl(url, id));
          const history = await get(c2cHistoryUrl(url, id, historyLang(document))).catch(() => null);
          const point = parseC2cWaypoint(document, history);
          if (point) return { status: "ok", point };
          console.warn("Point de passage camptocamp illisible");
        } catch (error) {
          console.warn("camptocamp injoignable", error);
        }
        return { status: "failed" };
      });
    },
    route(id: number): Promise<C2cRoute> {
      if (url === "off") return Promise.resolve({ status: "failed" });
      return keep<C2cRoute>(c2cRouteUrl(url, id), 2, async () => {
        try {
          const document = await get(c2cRouteUrl(url, id));
          // Sans historique, la fiche reste lisible : elle dit alors « Date de modification inconnue ».
          const history = await get(c2cHistoryUrl(url, id, historyLang(document))).catch(() => null);
          const route = parseC2cRoute(document, history);
          // Jamais en silence : une adresse de licence inconnue veut dire que l'API a changé, et qu'il faut relire ses conditions.
          if (route && !c2cLicenceKnown(document)) console.warn(`camptocamp : licence inattendue pour l'itinéraire ${id}, AlpiSafe garde CC BY-SA 3.0`);
          if (route) return { status: "ok", route };
          console.warn("Itinéraire camptocamp illisible");
        } catch (error) {
          console.warn("camptocamp injoignable", error);
        }
        return { status: "failed" };
      });
    },
  };
}

/** Conditions d'API de camptocamp : nom de l'application et moyen de contact. Fixe, pour rester joignable hors production. */
const USER_AGENT = "AlpiSafe (+https://alpisafe.vercel.app)";

export const c2cSource = createC2cSource({ url: providers.routes.c2c.url, userAgent: USER_AGENT });
