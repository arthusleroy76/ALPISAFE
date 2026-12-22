import { overpassUrl } from "@/domain/routes/osm";
import { object, text } from "@/domain/routes/read";
import { parkingQuery, parseParkings, type LatLng, type Parking } from "@/domain/parkings/parkings";
import { providers as configured } from "@/providers";

export type ParkingList = { status: "ok"; parkings: Parking[] } | { status: "busy" | "failed" };

type Options = {
  provider?: { enabled: boolean; url: string };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

const OVERLOADED = new Set([429, 502, 503, 504]);

/** Overpass, depuis l'appareil, sans cookie ; rien n'est gardé après la page. */
export function createParkings({ provider = configured.routes.osm, fetcher = fetch, timeoutMs = 30_000 }: Options = {}) {
  const find = async (from: LatLng): Promise<ParkingList> => {
    try {
      const response = await fetcher(overpassUrl(provider.url, parkingQuery(from)), { credentials: "omit", signal: AbortSignal.timeout(timeoutMs) });
      if (OVERLOADED.has(response.status)) return { status: "busy" };
      if (!response.ok) return { status: "failed" };
      const json = await response.json().catch(() => null);
      // Overpass hors délai répond 200 avec une `remark` : une liste tronquée pourrait cacher le plus proche.
      if (text(object(json).remark)) return { status: "busy" };
      const parkings = parseParkings(json, from);
      return parkings ? { status: "ok", parkings } : { status: "failed" };
    } catch (error) {
      console.warn("Overpass injoignable (parkings)", error);
      return { status: "failed" };
    }
  };
  return { find };
}
