import { KEEP_SECONDS, osmSource, overpassRequest } from "@/shared/osm/osm-server";
import { providers } from "@/shared/providers";

/** La source borne ses essais à 40 s au total, plus la pause de 2 s et un essai déjà parti. */
export const maxDuration = 60;

const STATUS = { ok: 200, busy: 429, failed: 502 } as const;
const noStore = { "cache-control": "no-store" };

/**
 * Overpass (OpenStreetMap), relayé par le serveur : les instances publiques ne répondent pas avec les en-têtes CORS quand elles saturent.
 * `?kind=routes&bbox=O,S,E,N&activity=<activité ou vide>[&id=<relation>]`, `?kind=ski&bbox=…`,
 * `?kind=cols&lat=…&lng=…`, `?kind=parkings&lat=…&lng=…`, `?kind=stops&lat=…&lng=…`, `?kind=refuge-opening&lat=…&lng=…`. Jamais une requête Overpass libre.
 */
export async function GET(request: Request) {
  if (!providers.routes.osm.enabled) return Response.json({ status: "failed" }, { status: 404, headers: noStore });
  const asked = overpassRequest(new URL(request.url).searchParams);
  if (!asked) return Response.json({ status: "failed" }, { status: 400, headers: noStore });
  const answer = await osmSource.ask(asked);
  const headers = answer.status === "ok" ? { "cache-control": `public, s-maxage=${KEEP_SECONDS[asked.kind]}, stale-while-revalidate=60` } : noStore;
  return Response.json(answer, { status: STATUS[answer.status], headers });
}
