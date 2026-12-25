import type { Bbox } from "@/shared/geo/geo";
import type { Waypoint, WaypointDetails } from "@/features/itineraires/logique/waypoints";

export type WaypointList = { status: "ok"; points: Waypoint[]; truncated: boolean } | { status: "busy" | "failed" };
export type WaypointSheet = { status: "ok"; point: WaypointDetails } | { status: "busy" | "failed" };

type Options = { fetcher?: (url: string, init?: RequestInit) => Promise<Response> };

/** Points de passage camptocamp, par le même relais que les itinéraires. Gardé le temps de la page, sauf les échecs. */
export function createWaypoints({ fetcher = fetch }: Options = {}) {
  const known = new Map<string, unknown>();
  const ask = async <T extends { status: "ok" }>(params: Record<string, string>): Promise<T | { status: "busy" | "failed" }> => {
    const url = `/api/itineraires/c2c?${new URLSearchParams(params)}`;
    const kept = known.get(url);
    if (kept) return kept as T;
    try {
      const response = await fetcher(url, { credentials: "same-origin", signal: AbortSignal.timeout(20_000) });
      const body = (await response.json().catch(() => null)) as T | { status: "busy" } | null;
      if (body?.status === "ok") {
        known.set(url, body);
        return body;
      }
      console.warn("Réponse du relais camptocamp inutilisable", response.status);
      return { status: body?.status === "busy" ? "busy" : "failed" };
    } catch (error) {
      console.warn("Relais camptocamp injoignable", error);
      return { status: "failed" };
    }
  };
  return {
    list: (bbox: Bbox): Promise<WaypointList> => ask<Extract<WaypointList, { status: "ok" }>>({ points: bbox.join(",") }),
    details: (id: number): Promise<WaypointSheet> => ask<Extract<WaypointSheet, { status: "ok" }>>({ point: String(id) }),
  };
}
