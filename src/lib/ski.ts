import { areaAround, type Bbox } from "@/domain/routes/geo";
import { overpassTimedOut, overpassUrl } from "@/domain/routes/osm";
import { parseSkiAnswer, skiQuery, type SkiAnswer } from "@/domain/ski/areas";
import { providers as configured } from "@/providers";

export type SkiList = { status: "ok"; area: { center: { lat: number; lng: number }; bbox: Bbox }; answer: SkiAnswer } | { status: "busy" | "failed" };

type Options = {
  provider?: { enabled: boolean; url: string };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

const OVERLOADED = new Set([429, 502, 503, 504]);

/** Overpass, depuis l'appareil, sans cookie ; rien n'est gardé après la page. */
export function createSki({ provider = configured.routes.osm, fetcher = fetch, timeoutMs = 30_000 }: Options = {}) {
  const find = async (center: { lat: number; lng: number }): Promise<SkiList> => {
    const area = areaAround(center);
    try {
      const response = await fetcher(overpassUrl(provider.url, skiQuery(area.bbox)), { credentials: "omit", signal: AbortSignal.timeout(timeoutMs) });
      if (OVERLOADED.has(response.status)) return { status: "busy" };
      if (!response.ok) return { status: "failed" };
      const json = await response.json().catch(() => null);
      if (overpassTimedOut(json, "way")) return { status: "busy" };
      const answer = parseSkiAnswer(json, center);
      return answer ? { status: "ok", area, answer } : { status: "failed" };
    } catch (error) {
      console.warn("Overpass injoignable (domaines skiables)", error);
      return { status: "failed" };
    }
  };
  return { find };
}
