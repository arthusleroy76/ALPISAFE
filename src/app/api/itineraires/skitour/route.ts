import { askedPoint } from "@/features/webcams/logique/webcams";
import { skitourConfigured, skitourSource } from "@/features/itineraires/donnees/skitour-server";

const STATUS = { ok: 200, busy: 429, failed: 502 } as const;
const headers = { "cache-control": "no-store" };
const refused = (status: 400 | 404) => Response.json({ status: "failed" }, { status, headers });

/**
 * Topo-guide de Skitour, relayé avec la clé du serveur. `?lat=&lng=` : topos proches d'un point des Alpes ou des
 * Pyrénées, arrondi à 0,01° ; `?topo=<n>` : sommets, auteur et dates des sorties récentes d'un topo.
 */
export async function GET(request: Request) {
  if (!skitourConfigured) return refused(404);
  const asked = new URL(request.url).searchParams;
  const topo = asked.get("topo");
  if (topo !== null) {
    if (!/^[1-9]\d{0,8}$/.test(topo) || asked.size !== 1) return refused(400);
    const answer = await skitourSource.topo(Number(topo));
    return Response.json(answer, { status: STATUS[answer.status], headers });
  }
  const point = askedPoint(asked.get("lat"), asked.get("lng"));
  if (!point) return refused(400);
  const answer = await skitourSource.topos(point);
  return Response.json(answer, { status: STATUS[answer.status], headers });
}
