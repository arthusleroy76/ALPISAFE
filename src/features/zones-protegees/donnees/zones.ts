import { firstContact, type Segments } from "@/features/zones-protegees/logique/geometry";
import { parseBolzano, parseDistricts, parseFrenchWfs, parseShooting, parseSpain, parseVorarlberg, type FrenchWfsLayer } from "@/features/zones-protegees/logique/layers";
import {
  AREA_BOUNDS, SOURCE_IDS, areaOf, isPath, overlaps, parseFrench, parseSwiss, touched, traceBounds,
  type Bounds, type Candidate, type Candidates, type SourceId, type TouchedZone,
} from "@/features/zones-protegees/logique/zones";
import { object } from "@/shared/validation/read";
import { providers as configured, type Providers } from "@/shared/providers";

/**
 * `failed` : la source n'a pas répondu en entier. `outside` : la trace est hors de son rectangle, rien n'est demandé.
 * `hidden` : le tracé touche une zone qu'AlpiSafe n'affiche pas.
 */
export type SourceAnswer = { status: "ok" | "failed" | "outside" | "off"; zones: TouchedZone[]; hidden: boolean };
export type ZoneAnswer = Record<SourceId, SourceAnswer>;

type Options = {
  provider?: Providers["zones"];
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
/** Route d'AlpiSafe qui relaie la couche du Vorarlberg. */
const VORARLBERG_RELAY = "/api/zones/vorarlberg";

export function createZones({ provider = configured.zones, fetcher = fetch, timeoutMs = 30_000 }: Options = {}) {
  const json = async (url: string, cache: RequestCache = "no-store") => {
    // La Géoplateforme autorise 21 jours de cache : sans « no-store », une couche périmée reviendrait sans le dire.
    const response = await fetcher(url, { credentials: "omit", cache, signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) throw new Error(`Réponse ${response.status}`);
    return object(await response.json());
  };

  const swissResults = async (layer: string, box: Bounds): Promise<unknown[] | null> => {
    const results: unknown[] = [];
    for (let page = 0; page < SWISS_PAGES; page += 1) {
      const query = new URLSearchParams({
        geometry: box.join(","), geometryType: "esriGeometryEnvelope", layers: `all:${layer}`,
        sr: "4326", tolerance: "0", returnGeometry: "true", geometryFormat: "geojson", lang: "fr",
        limit: String(SWISS_PAGE), offset: String(page * SWISS_PAGE),
      });
      const found = (await json(`${provider.ch.url}/api/MapServer/identify?${query}`)).results;
      if (!Array.isArray(found)) return null;
      results.push(...found);
      // Le plafond vaut par table (zones, chemins) : les chemins remplissent encore des pages quand les zones sont finies.
      if (found.filter((result) => !isPath(result)).length < SWISS_PAGE) return results;
    }
    return null;
  };

  const readable = (zones: Candidate[] | null): Candidates | null => zones && { zones, hidden: [] };

  const mnhn = async ([west, south, east, north]: Bounds): Promise<Candidates | null> => {
    const geom = JSON.stringify({ type: "Polygon", coordinates: [[[west, south], [east, south], [east, north], [west, north], [west, south]]] });
    const query = new URLSearchParams({ geom, _limit: String(FRENCH_LIMIT) });
    const layers = await Promise.all((["rnn", "rnc", "pn"] as const).map(async (layer) => {
      const found = (await json(`${provider.fr.url}/nature/${layer}?${query}`)).features;
      return Array.isArray(found) && found.length < FRENCH_LIMIT ? parseFrench(layer, found) : null;
    }));
    return readable(layers.every((zones) => zones !== null) ? layers.flat() : null);
  };

  const wfs = (layer: FrenchWfsLayer) => async (box: Bounds) => {
    const query = new URLSearchParams({
      SERVICE: "WFS", VERSION: "2.0.0", REQUEST: "GetFeature", TYPENAMES: `patrinat_${layer}:${layer}`, OUTPUTFORMAT: "application/json",
      COUNT: String(FRENCH_LIMIT), SRSNAME: "EPSG:4326", BBOX: `${box.join(",")},EPSG:4326`,
    });
    const { features, numberMatched } = await json(`${provider.frWfs.url}?${query}`);
    const complete = Array.isArray(features) && features.length < FRENCH_LIMIT && !(Number(numberMatched) > features.length);
    return readable(complete ? parseFrenchWfs(layer, features) : null);
  };

  const vorarlberg = async () => {
    const { features } = await json(VORARLBERG_RELAY);
    return readable(Array.isArray(features) && features.length ? parseVorarlberg(features) : null);
  };

  const bolzano = async (box: Bounds) => {
    const query = new URLSearchParams({
      service: "WFS", version: "2.0.0", request: "GetFeature", typeNames: "p_bz-TerritorialPlans:LandscapePlan-NationalAndNaturalParks",
      outputFormat: "application/json", srsName: "EPSG:4326", bbox: `${box.join(",")},EPSG:4326`,
    });
    const { features } = await json(`${provider.bolzano.url}?${query}`);
    return readable(Array.isArray(features) ? parseBolzano(features) : null);
  };

  /** Fichier servi par AlpiSafe, revalidé à chaque demande : rien de la trace n'est envoyé. */
  const spain = async () => readable(parseSpain(await json(provider.spain.url, "no-cache")));

  type Reader = (box: Bounds) => Promise<Candidates | null>;
  const swiss = (layer: string, parse: (results: unknown[]) => Candidates | null): Reader => async (box) => {
    const results = await swissResults(layer, box);
    return results && parse(results);
  };
  const sources: Record<SourceId, [{ enabled: boolean }, Reader]> = {
    "fr-mnhn": [provider.fr, mnhn],
    "fr-apb": [provider.frWfs, wfs("apb")],
    "fr-rnr": [provider.frWfs, wfs("rnr")],
    "fr-rncfs": [provider.frWfs, wfs("rncfs")],
    "fr-rb": [provider.frWfs, wfs("rb")],
    "ch-tranquillite": [provider.ch, swiss("ch.bafu.wrz-wildruhezonen_portal", parseSwiss)],
    "ch-districts": [provider.ch, swiss("ch.bafu.bundesinventare-jagdbanngebiete", (results) => readable(parseDistricts(results)))],
    "ch-tirs": [provider.ch, swiss("ch.vbs.schiessanzeigen", (results) => readable(parseShooting(results)))],
    "at-vorarlberg": [provider.vorarlberg, vorarlberg],
    "it-bolzano": [provider.bolzano, bolzano],
    "es-enp": [provider.spain, spain],
  };

  const without = (status: SourceAnswer["status"]): SourceAnswer => ({ status, zones: [], hidden: false });
  const ask = async (id: SourceId, box: Bounds | null, segments: Segments): Promise<SourceAnswer> => {
    const [service, read] = sources[id];
    if (!service.enabled) return without("off");
    if (!box || !overlaps(box, AREA_BOUNDS[areaOf(id)])) return without("outside");
    try {
      const candidates = await read(box);
      if (!candidates) return without("failed");
      return { status: "ok", zones: touched(candidates.zones, segments), hidden: candidates.hidden.some((shape) => firstContact(segments, shape) !== null) };
    } catch (error) {
      console.warn(`Zones protégées injoignables (${id})`, error);
      return without("failed");
    }
  };

  const find = async (segments: Segments): Promise<ZoneAnswer> => {
    const box = traceBounds(segments);
    const answers = await Promise.all(SOURCE_IDS.map(async (id) => [id, await ask(id, box, segments)] as const));
    return Object.fromEntries(answers) as ZoneAnswer;
  };
  return { find };
}
