import { object } from "@/shared/validation/read";
import { parseParkings, parseRoadRestrictions, type LatLng, type Parking, type RoadRestriction } from "@/features/parkings/logique/parkings";
import { providers as configured } from "@/shared/providers";

export type ParkingList = { status: "ok"; parkings: Parking[]; roads: RoadRestriction[] } | { status: "busy" | "failed" };

type Options = {
  provider?: { enabled: boolean; url: string };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

/** Overpass, par le relais du serveur d'AlpiSafe, qui garde la réponse 15 min ; la page ne la garde pas après sa fermeture. */
export function createParkings({ provider = configured.routes.osm, fetcher = fetch, timeoutMs = 60_000 }: Options = {}) {
  const find = async (from: LatLng): Promise<ParkingList> => {
    if (!provider.enabled) return { status: "failed" };
    try {
      const address = `/api/osm?${new URLSearchParams({ kind: "parkings", lat: String(Number(from.lat.toFixed(4))), lng: String(Number(from.lng.toFixed(4))) })}`;
      const response = await fetcher(address, { credentials: "same-origin", signal: AbortSignal.timeout(timeoutMs) });
      const body = object(await response.json().catch(() => null));
      // Le relais dit « busy » aussi pour un Overpass hors délai : une liste tronquée pourrait cacher le plus proche.
      if (body.status === "busy") return { status: "busy" };
      if (body.status !== "ok") return { status: "failed" };
      const parkings = parseParkings(body.data, from);
      const roads = parseRoadRestrictions(body.data);
      return parkings && roads ? { status: "ok", parkings, roads } : { status: "failed" };
    } catch (error) {
      console.warn("Relais OpenStreetMap injoignable (parkings)", error);
      return { status: "failed" };
    }
  };
  return { find };
}
