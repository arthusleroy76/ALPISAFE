import { object } from "@/shared/validation/read";
import type { LatLng } from "@/features/parkings/logique/parkings";
import { parseStops, type Stop } from "@/features/parkings/logique/stops";
import { providers as configured } from "@/shared/providers";

export type StopList = { status: "ok"; stops: Stop[] } | { status: "busy" | "failed" };

type Options = {
  provider?: { enabled: boolean; url: string };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

/** Overpass, par le relais du serveur d'AlpiSafe, qui garde la réponse 15 min ; la page ne la garde pas après sa fermeture. */
export function createStops({ provider = configured.routes.osm, fetcher = fetch, timeoutMs = 60_000 }: Options = {}) {
  const find = async (from: LatLng): Promise<StopList> => {
    if (!provider.enabled) return { status: "failed" };
    try {
      const address = `/api/osm?${new URLSearchParams({ kind: "stops", lat: String(Number(from.lat.toFixed(4))), lng: String(Number(from.lng.toFixed(4))) })}`;
      const response = await fetcher(address, { credentials: "same-origin", signal: AbortSignal.timeout(timeoutMs) });
      const body = object(await response.json().catch(() => null));
      if (body.status === "busy") return { status: "busy" };
      const stops = body.status === "ok" ? parseStops(body.data, from, new Date().toISOString().slice(0, 10)) : null;
      return stops ? { status: "ok", stops } : { status: "failed" };
    } catch (error) {
      console.warn("Relais OpenStreetMap injoignable (arrêts)", error);
      return { status: "failed" };
    }
  };
  return { find };
}
