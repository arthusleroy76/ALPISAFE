/**
 * geo.admin.ch, interrogé par le navigateur : un rectangle, des pages, jamais de quadrillage (règles d'usage).
 * Chargé à la demande : la page « Préparer » n'a pas la place de ce code.
 */
import { CLOSURES_LAYER, entersSwitzerland, parseClosures, type Closure } from "@/features/itineraires/logique/closures";
import { parseSwissDate, parseSwissList, parseSwissRoute, SWISS_LAYER } from "@/features/itineraires/logique/swiss";
import type { RouteDetails, RouteSummary } from "@/features/itineraires/logique/c2c";
import { COUNTRY_BOUNDS, overlaps, traceBounds, type Bounds } from "@/features/zones-protegees/logique/zones";
import { providers as configured, type Providers } from "@/shared/providers";
import { swissFeatureId } from "@/shared/validation/links";

/** Plafond du service par demande, et nombre de pages au-delà duquel la liste est tenue pour coupée. */
const PAGE = 200;
const PAGES = 5;
/** En degrés, environ 150 à 200 m : plus large que la distance comparée. */
const PAD = 0.002;

/** `outside` : le rectangle est hors du pays, rien n'a été demandé. */
export type SwissList = { status: "ok"; routes: RouteSummary[]; outside?: true } | { status: "busy" | "failed" };
export type SwissSheet = { status: "ok"; route: RouteDetails & { cut?: boolean; gaps?: boolean } } | { status: "busy" | "failed" };
export type ClosuresAnswer = { status: "ok"; closures: Closure[]; truncated: boolean; readAt: number } | { status: "busy" | "failed" | "outside" };

type Options = {
  provider?: Providers["routes"]["ch"];
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
  timeoutMs?: number;
};

export function createSwiss({ provider = configured.routes.ch, fetcher = fetch, now = Date.now, timeoutMs = 30_000 }: Options = {}) {
  const ask = async (path: string) => {
    const response = await fetcher(`${provider.url}/api/MapServer${path}`, { credentials: "omit", signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) throw Object.assign(new Error(`Réponse ${response.status}`), { busy: response.status === 429 });
    return response;
  };
  const failure = (what: string, error: unknown) => {
    console.warn(`${what} : geo.admin.ch injoignable`, error);
    return { status: (error as { busy?: boolean }).busy ? ("busy" as const) : ("failed" as const) };
  };
  /** Les pages réunies sont lues d'un bloc : deux objets d'un même signalement peuvent être sur deux pages. `null` : illisible. */
  const identify = async <T>(layer: string, box: Bounds, geometry: boolean, parse: (json: unknown) => T[] | null) => {
    const results: unknown[] = [];
    let truncated = true;
    for (let page = 0; truncated && page < PAGES; page += 1) {
      const query = new URLSearchParams({
        geometry: box.join(","), geometryType: "esriGeometryEnvelope", layers: `all:${layer}`, sr: "4326", tolerance: "0",
        returnGeometry: String(geometry), geometryFormat: "geojson", lang: "fr", limit: String(PAGE), offset: String(page * PAGE),
      });
      const json = (await (await ask(`/identify?${query}`)).json()) as { results?: unknown[] };
      if (!Array.isArray(json.results)) return null;
      results.push(...json.results);
      truncated = json.results.length >= PAGE;
    }
    const items = parse({ results });
    return items && { items, truncated };
  };

  return {
    async list(box: Bounds): Promise<SwissList> {
      if (!overlaps(box, COUNTRY_BOUNDS.ch)) return { status: "ok", routes: [], outside: true };
      try {
        const found = await identify(SWISS_LAYER, box, false, parseSwissList);
        if (!found) return { status: "failed" };
        // Numéros croissants : les itinéraires nationaux d'abord quand la liste est plafonnée.
        return { status: "ok", routes: found.items.sort((a, b) => a.id - b.id) };
      } catch (error) {
        return failure("Liste de La Suisse à pied", error);
      }
    },
    async route(id: number): Promise<SwissSheet> {
      try {
        const query = new URLSearchParams({ sr: "4326", geometryFormat: "geojson", lang: "fr" });
        const [feature, date] = await Promise.all([
          ask(`/${SWISS_LAYER}/${swissFeatureId(id)}?${query}`).then((response) => response.json()),
          // Sans la date, la fiche reste lisible : elle la dit inconnue.
          ask(`/${SWISS_LAYER}/legend?lang=fr`).then((response) => response.text()).then(parseSwissDate).catch(() => null),
        ]);
        const route = parseSwissRoute(feature, date);
        return route ? { status: "ok", route } : { status: "failed" };
      } catch (error) {
        return failure("Fiche de La Suisse à pied", error);
      }
    },
    async closures(lines: Array<Array<{ lat: number; lon: number }>>): Promise<ClosuresAnswer> {
      // Le rectangle dépasse le tracé d'au moins `PAD` de chaque côté : un signalement au bord est demandé.
      const corners = lines.flat().flatMap(({ lat, lon }) => [{ lat: lat - PAD, lon: lon - PAD }, { lat: lat + PAD, lon: lon + PAD }]);
      const box = traceBounds([{ points: corners }]);
      if (!box || !entersSwitzerland(lines)) return { status: "outside" };
      try {
        const found = await identify(CLOSURES_LAYER, box, true, parseClosures);
        return found ? { status: "ok", closures: found.items, truncated: found.truncated, readAt: now() } : { status: "failed" };
      } catch (error) {
        return failure("Fermetures des chemins", error);
      }
    },
  };
}
