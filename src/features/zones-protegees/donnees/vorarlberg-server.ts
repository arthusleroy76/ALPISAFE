/**
 * Relais des zones de repos de la faune du Vorarlberg (WFS de VoGIS, sans en-tête CORS). La couche entière est demandée,
 * gardée un jour sur le serveur : rien de la trace ne part. Seuls les champs affichés sont transmis.
 */
import { providers } from "@/shared/providers";
import { object } from "@/shared/validation/read";

const KEEP_MS = 24 * 3600_000;
const FIELDS = ["name", "befristet_", "befristet1", "bescheid_d", "zahl"];
export const FETCH_TIMEOUT_MS = 15_000;

export type VorarlbergLayer = { features: Array<{ id: unknown; geometry: unknown; properties: Record<string, unknown> }> };
type Options = { base: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };

export function createVorarlbergRelay({ base, fetcher = fetch, now = Date.now }: Options) {
  let kept: { layer: Promise<VorarlbergLayer | null>; until: number } | null = null;

  const ask = async (): Promise<VorarlbergLayer | null> => {
    const query = new URLSearchParams({
      service: "WFS", version: "1.1.0", request: "GetFeature", typeName: "vogis:wildruhezone", outputFormat: "application/json", srsName: "EPSG:4326",
    });
    try {
      const response = await fetcher(`${base}?${query}`, { cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      const found = response.ok ? object(await response.json()).features : null;
      // La couche compte des dizaines de zones : une réponse vide est une panne, pas une absence de zone.
      if (!Array.isArray(found) || !found.length) return null;
      return {
        features: found.map((item) => {
          const { id, geometry, properties } = object(item);
          const all = object(properties);
          return { id, geometry, properties: Object.fromEntries(FIELDS.map((field) => [field, all[field]])) };
        }),
      };
    } catch (error) {
      console.warn("Zones de repos du Vorarlberg injoignables", error);
      return null;
    }
  };

  const read = async () => {
    if (!kept || now() >= kept.until) {
      const fresh = { layer: ask(), until: now() + KEEP_MS };
      kept = fresh;
      void fresh.layer.then((layer) => { if (!layer && kept === fresh) kept = null; });
    }
    return kept.layer;
  };
  return { read };
}

export const vorarlbergRelay = createVorarlbergRelay({ base: providers.zones.vorarlberg.url });
