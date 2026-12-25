import { areaAround, type Bbox } from "@/shared/geo/geo";
import { object } from "@/shared/validation/read";
import { parseSkiAnswer, type SkiAnswer } from "@/features/domaines-skiables/logique/areas";
import { providers as configured } from "@/shared/providers";

export type SkiList = { status: "ok"; area: { center: { lat: number; lng: number }; bbox: Bbox }; answer: SkiAnswer } | { status: "busy" | "failed" };

type Options = {
  provider?: { enabled: boolean; url: string };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

/** Overpass, par le relais du serveur d'AlpiSafe ; rien n'est gardé après la page. */
export function createSki({ provider = configured.routes.osm, fetcher = fetch, timeoutMs = 60_000 }: Options = {}) {
  const find = async (center: { lat: number; lng: number }): Promise<SkiList> => {
    if (!provider.enabled) return { status: "failed" };
    const area = areaAround(center);
    try {
      const address = `/api/osm?${new URLSearchParams({ kind: "ski", bbox: area.bbox.join(",") })}`;
      const response = await fetcher(address, { credentials: "same-origin", signal: AbortSignal.timeout(timeoutMs) });
      const body = object(await response.json().catch(() => null));
      if (body.status === "busy") return { status: "busy" };
      if (body.status !== "ok") return { status: "failed" };
      const answer = parseSkiAnswer(body.data, center);
      return answer ? { status: "ok", area, answer } : { status: "failed" };
    } catch (error) {
      console.warn("Relais OpenStreetMap injoignable (domaines skiables)", error);
      return { status: "failed" };
    }
  };
  return { find };
}
