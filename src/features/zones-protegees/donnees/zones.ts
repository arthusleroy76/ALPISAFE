import type { Segments } from "@/features/zones-protegees/logique/geometry";
import { COUNTRY_BOUNDS, overlaps, parseFrench, isPath, parseSwiss, touched, traceBounds, type Bounds, type Candidates, type TouchedZone } from "@/features/zones-protegees/logique/zones";
import { firstContact } from "@/features/zones-protegees/logique/geometry";
import { object } from "@/shared/validation/read";
import { providers as configured } from "@/shared/providers";

/**
 * `failed` : la source n'a pas répondu en entier. `outside` : la trace est hors de son pays, rien n'est demandé.
 * `hidden` : le tracé touche une zone qu'AlpiSafe n'affiche pas.
 */
export type SourceAnswer = { status: "ok" | "failed" | "outside" | "off"; zones: TouchedZone[]; hidden: boolean };
export type ZoneAnswer = { ch: SourceAnswer; fr: SourceAnswer };

type Service = { enabled: boolean; url: string };
type Options = {
  provider?: { ch: Service; fr: Service };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

/** Plafonds des services : 200 objets par page chez geo.admin.ch, 1000 par demande chez API Carto. */
const SWISS_PAGE = 200;
/**
 * Borne haute : la couche entière tient en six pages de contours (essai du 22/12/2026). Au-delà, la liste est tenue
 * pour coupée. On pagine sur le seul rectangle de la trace : quadriller le service est interdit par ses règles d'usage.
 */
const SWISS_PAGES = 10;
const FRENCH_LIMIT = 1000;

export function createZones({ provider = configured.zones, fetcher = fetch, timeoutMs = 30_000 }: Options = {}) {
  const json = async (url: string) => {
    const response = await fetcher(url, { credentials: "omit", signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) throw new Error(`Réponse ${response.status}`);
    return object(await response.json());
  };

  const swiss = async (box: Bounds): Promise<Candidates | null> => {
    const results: unknown[] = [];
    for (let page = 0; page < SWISS_PAGES; page += 1) {
      const query = new URLSearchParams({
        geometry: box.join(","), geometryType: "esriGeometryEnvelope", layers: "all:ch.bafu.wrz-wildruhezonen_portal",
        sr: "4326", tolerance: "0", returnGeometry: "true", geometryFormat: "geojson", lang: "fr",
        limit: String(SWISS_PAGE), offset: String(page * SWISS_PAGE),
      });
      const found = (await json(`${provider.ch.url}/api/MapServer/identify?${query}`)).results;
      if (!Array.isArray(found)) return null;
      results.push(...found);
      // Le plafond vaut par table (zones, chemins) : les chemins remplissent encore des pages quand les zones sont finies.
      if (found.filter((result) => !isPath(result)).length < SWISS_PAGE) return parseSwiss(results);
    }
    return null;
  };

  const french = async ([west, south, east, north]: Bounds): Promise<Candidates | null> => {
    const geom = JSON.stringify({ type: "Polygon", coordinates: [[[west, south], [east, south], [east, north], [west, north], [west, south]]] });
    const query = new URLSearchParams({ geom, _limit: String(FRENCH_LIMIT) });
    const layers = await Promise.all((["rnn", "rnc", "pn"] as const).map(async (layer) => {
      const found = (await json(`${provider.fr.url}/nature/${layer}?${query}`)).features;
      return Array.isArray(found) && found.length < FRENCH_LIMIT ? parseFrench(layer, found) : null;
    }));
    return layers.every((zones) => zones !== null) ? { zones: layers.flat(), hidden: [] } : null;
  };

  const source = async (service: Service, country: "ch" | "fr", box: Bounds, read: (box: Bounds) => Promise<Candidates | null>, segments: Segments): Promise<SourceAnswer> => {
    const without = (status: SourceAnswer["status"]): SourceAnswer => ({ status, zones: [], hidden: false });
    if (!service.enabled) return without("off");
    if (!overlaps(box, COUNTRY_BOUNDS[country])) return without("outside");
    try {
      const candidates = await read(box);
      if (!candidates) return without("failed");
      return { status: "ok", zones: touched(candidates.zones, segments), hidden: candidates.hidden.some((shape) => firstContact(segments, shape) !== null) };
    } catch (error) {
      console.warn(`Zones protégées injoignables (${country})`, error);
      return without("failed");
    }
  };

  const find = async (segments: Segments): Promise<ZoneAnswer> => {
    const box = traceBounds(segments);
    const nothing: SourceAnswer = { status: "outside", zones: [], hidden: false };
    if (!box) return { ch: nothing, fr: nothing };
    const [ch, fr] = await Promise.all([source(provider.ch, "ch", box, swiss, segments), source(provider.fr, "fr", box, french, segments)]);
    return { ch, fr };
  };
  return { find };
}
