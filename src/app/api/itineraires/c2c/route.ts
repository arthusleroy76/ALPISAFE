import { isRouteActivity } from "@/features/itineraires/logique/c2c";
import { askedRoutesArea } from "@/shared/geo/geo";
import { checkQuery } from "@/shared/recherche-lieux/places";
import { c2cSource } from "@/features/itineraires/donnees/routes-server";
import { providers } from "@/shared/providers";

const STATUS = { ok: 200, busy: 429, failed: 502 } as const;
const headers = { "cache-control": "no-store" };
const invalid = () => Response.json({ status: "failed" }, { status: 400, headers });

/**
 * Itinéraires de camptocamp, relayés par le serveur (l'API refuse les demandes d'un navigateur).
 * `?bbox=O,S,E,N&activity=<activité ou vide>` pour une zone, `?id=<n>` pour un itinéraire,
 * `?q=<texte>&activity=<activité ou vide>` pour une recherche par nom (depuis « Chercher un lieu »),
 * `?points=O,S,E,N` et `?point=<n>` pour les points de passage (refuges, abris, eau, accès).
 */
export async function GET(request: Request) {
  if (!providers.routes.c2c.enabled) return Response.json({ status: "failed" }, { status: 404, headers });
  const asked = new URL(request.url).searchParams;
  const reply = (answer: { status: keyof typeof STATUS }) => Response.json(answer, { status: STATUS[answer.status], headers });
  const point = asked.get("point");
  if (point !== null) return /^[1-9]\d{0,9}$/.test(point) ? reply(await c2cSource.point(Number(point))) : invalid();
  const points = asked.get("points");
  if (points !== null) {
    const box = askedRoutesArea(points);
    return box ? reply(await c2cSource.points(box)) : invalid();
  }
  const id = asked.get("id");
  if (id !== null) {
    if (!/^[1-9]\d{0,9}$/.test(id)) return invalid();
    const answer = await c2cSource.route(Number(id));
    return Response.json(answer, { status: STATUS[answer.status], headers });
  }
  const activity = asked.get("activity") ?? "";
  if (activity !== "" && !isRouteActivity(activity)) return invalid();
  const q = asked.get("q");
  if (q !== null) {
    const checked = checkQuery(q);
    if (checked.query === undefined) return invalid();
    const answer = await c2cSource.search(checked.query, activity);
    return Response.json(answer, { status: STATUS[answer.status], headers });
  }
  const area = askedRoutesArea(asked.get("bbox"));
  if (!area) return invalid();
  const answer = await c2cSource.list(area, activity);
  return Response.json(answer, { status: STATUS[answer.status], headers });
}
