import type { Segments } from "@/domain/zones/geometry";
import { COUNTRY_BOUNDS, overlaps, parseFrench, parseSwiss, touched, traceBounds, type Bounds, type Candidate, type TouchedZone } from "@/domain/zones/zones";
import { object } from "@/domain/routes/read";
import { providers as configured } from "@/providers";

/** `failed` : la source n'a pas répondu en entier. `outside` : la trace est hors de son pays, rien n'est demandé. */
export type SourceAnswer = { status: "ok" | "failed" | "outside" | "off"; zones: TouchedZone[] };
export type ZoneAnswer = { ch: SourceAnswer; fr: SourceAnswer };

type Service = { enabled: boolean; url: string };
type Options = {
  provider?: { ch: Service; fr: Service };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

/** Plafonds des services : 200 objets par page chez geo.admin.ch, 1000 par demande chez API Carto. */
const SWISS_PAGE = 200;
/** Au-delà, la liste est tenue pour coupée : pas de quadrillage du service, interdit par ses règles d'usage. */
const SWISS_PAGES = 3;
const FRENCH_LIMIT = 1000;

export function createZones({ provider = configured.zones, fetcher = fetch, timeoutMs = 30_000 }: Options = {}) {
  const json = async (url: string) => {
    const response = await fetcher(url, { credentials: "omit", signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) throw new Error(`Réponse ${response.status}`);
    return object(await response.json());
  };

  const swiss = async (box: Bounds): Promise<Candidate[] | null> => {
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
      // La couche a deux tables (zones et chemins), chacune avec ce plafond : une page sous le plafond est la dernière.
      if (found.length < SWISS_PAGE) return parseSwiss(results);
    }
    return null;
  };

  const french = async ([west, south, east, north]: Bounds): Promise<Candidate[] | null> => {
    const geom = JSON.stringify({ type: "Polygon", coordinates: [[[west, south], [east, south], [east, north], [west, north], [west, south]]] });
    const query = new URLSearchParams({ geom, _limit: String(FRENCH_LIMIT) });
    const layers = await Promise.all((["rnn", "rnc", "pn"] as const).map(async (layer) => {
      const found = (await json(`${provider.fr.url}/nature/${layer}?${query}`)).features;
      return Array.isArray(found) && found.length < FRENCH_LIMIT ? parseFrench(layer, found) : null;
    }));
    return layers.every((zones) => zones !== null) ? layers.flat() : null;
  };

  const source = async (service: Service, country: "ch" | "fr", box: Bounds, read: (box: Bounds) => Promise<Candidate[] | null>, segments: Segments): Promise<SourceAnswer> => {
    if (!service.enabled) return { status: "off", zones: [] };
    if (!overlaps(box, COUNTRY_BOUNDS[country])) return { status: "outside", zones: [] };
    try {
      const candidates = await read(box);
      return candidates ? { status: "ok", zones: touched(candidates, segments) } : { status: "failed", zones: [] };
    } catch (error) {
      console.warn(`Zones protégées injoignables (${country})`, error);
      return { status: "failed", zones: [] };
    }
  };

  const find = async (segments: Segments): Promise<ZoneAnswer> => {
    const box = traceBounds(segments);
    if (!box) return { ch: { status: "outside", zones: [] }, fr: { status: "outside", zones: [] } };
    const [ch, fr] = await Promise.all([source(provider.ch, "ch", box, swiss, segments), source(provider.fr, "fr", box, french, segments)]);
    return { ch, fr };
  };
  return { find };
}
