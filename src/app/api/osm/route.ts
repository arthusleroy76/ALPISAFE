import { KEEP_SECONDS, osmSource, overpassRequest } from "@/lib/osm-server";
import { providers } from "@/providers";

/** Deux essais de 25 s et une pause de 2 s au pire. */
export const maxDuration = 60;

const STATUS = { ok: 200, busy: 429, failed: 502 } as const;
const noStore = { "cache-control": "no-store" };

/**
 * Overpass (OpenStreetMap), relayé par le serveur : l'instance publique ne répond pas avec les en-têtes CORS quand elle sature.
 * `?kind=routes&bbox=O,S,E,N&activity=<activité ou vide>[&id=<relation>]`, `?kind=ski&bbox=…`,
 * `?kind=parkings&lat=…&lng=…`, `?kind=refuge-opening&lat=…&lng=…`. Jamais une requête Overpass libre.
 */
export async function GET(request: Request) {
  if (!providers.routes.osm.enabled) return Response.json({ status: "failed" }, { status: 404, headers: noStore });
  const asked = overpassRequest(new URL(request.url).searchParams);
  if (!asked) return Response.json({ status: "failed" }, { status: 400, headers: noStore });
  const answer = await osmSource.ask(asked);
  const headers = answer.status === "ok" ? { "cache-control": `public, s-maxage=${KEEP_SECONDS[asked.kind]}, stale-while-revalidate=60` } : noStore;
  return Response.json(answer, { status: STATUS[answer.status], headers });
}
