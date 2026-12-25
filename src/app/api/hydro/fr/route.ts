import { connection } from "next/server";
import { answerHydro, readHydro } from "@/features/debits-et-glace/donnees/hydro-server";
import { providers } from "@/shared/providers";

/**
 * Stations hydrométriques françaises (Hub'Eau) près d'un point : `?lat=45.05&lng=6.4`. Le point est arrondi à 0,01° avant
 * d'être passé à Hub'Eau, qui ne reçoit ni l'adresse de la personne ni son point exact.
 */
export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const { status, body, headers } = await answerHydro(params.get("lat"), params.get("lng"), readHydro, providers.hubeau.enabled);
  return Response.json(body, { status, headers });
}
