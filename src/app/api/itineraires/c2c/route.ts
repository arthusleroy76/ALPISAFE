import { ACTIVITIES, type ActivityId } from "@/domain/outing/rating";
import { askedRoutesArea } from "@/domain/routes/geo";
import { c2cSource } from "@/lib/routes-server";
import { providers } from "@/providers";

const STATUS = { ok: 200, busy: 429, failed: 502 } as const;
const headers = { "cache-control": "no-store" };
const invalid = () => Response.json({ status: "failed" }, { status: 400, headers });

/**
 * Itinéraires de camptocamp, relayés par le serveur (l'API refuse les demandes d'un navigateur).
 * `?bbox=O,S,E,N&activity=<activité ou vide>` pour une zone, `?id=<n>` pour un itinéraire.
 */
export async function GET(request: Request) {
  if (!providers.routes.c2c.enabled) return Response.json({ status: "failed" }, { status: 404, headers });
  const asked = new URL(request.url).searchParams;
  const id = asked.get("id");
  if (id !== null) {
    if (!/^[1-9]\d{0,9}$/.test(id)) return invalid();
    const answer = await c2cSource.route(Number(id));
    return Response.json(answer, { status: STATUS[answer.status], headers });
  }
  const area = askedRoutesArea(asked.get("bbox"));
  const activity = asked.get("activity") ?? "";
  if (!area || (activity !== "" && !ACTIVITIES.some((known) => known.id === activity))) return invalid();
  const answer = await c2cSource.list(area, activity as ActivityId | "");
  return Response.json(answer, { status: STATUS[answer.status], headers });
}
