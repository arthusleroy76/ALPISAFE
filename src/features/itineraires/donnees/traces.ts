/**
 * La Suisse à pied et les chemins seuls d'OpenStreetMap, vus du client des itinéraires.
 * Chargé à la demande : la page « Préparer » n'a pas la place de ce code.
 */
import { createSwiss, type SwissList } from "./swiss";
import type { RouteSummary } from "@/features/itineraires/logique/c2c";
import { parseOverpassWays, type WaySummary } from "@/features/itineraires/logique/osm-ways";
import { MAX_PER_SOURCE } from "@/features/itineraires/logique/routes";
import type { Bbox } from "@/shared/geo/geo";

export { parseOverpassWay } from "@/features/itineraires/logique/osm-ways";
export { createSwiss };

/** Gardé le temps de la page, sauf les échecs. */
export async function swissList(options: Parameters<typeof createSwiss>[0], bbox: Bbox, known: Map<string, unknown>): Promise<SwissList> {
  const key = `ch ${bbox.join(",")}`;
  const kept = known.get(key) as RouteSummary[] | undefined;
  if (kept) return { status: "ok", routes: kept };
  const answer = await createSwiss(options).list(bbox);
  if (answer.status === "ok" && !answer.outside) known.set(key, answer.routes);
  return answer;
}

export const withWays = (relations: RouteSummary[], json: unknown): RouteSummary[] => [...relations, ...parseOverpassWays(json)];

/** Plafond des chemins dans la requête Overpass (`out body geom 100`). */
const WAYS_ASKED = 100;

/**
 * Relations et chemins seuls, chacun son plafond. Un chemin recopié de camptocamp n'est masqué que si la liste
 * camptocamp est entière et porte au moins un itinéraire de la même activité : sinon la copie reste à montrer.
 */
export function splitOsm(routes: WaySummary[], c2c: RouteSummary[]) {
  const whole = c2c.length < MAX_PER_SOURCE;
  const shown = (route: WaySummary) => !(route.copiesC2c && whole && c2c.some((other) => other.activities.some((a) => route.activities.includes(a))));
  const own = routes.filter(shown);
  const ways = own.filter((route) => route.source === "osm-way");
  return {
    lists: [own.filter((route) => route.source === "osm"), ways],
    copies: routes.length - own.length,
    waysCut: ways.length > MAX_PER_SOURCE || routes.filter((route) => route.source === "osm-way").length >= WAYS_ASKED,
  };
}

/** Nombre d'itinéraires officiels de la zone quand la liste dépasse le plafond, sinon zéro. */
export const cutAt = (routes: RouteSummary[]) => (routes.length > MAX_PER_SOURCE ? routes.length : 0);
