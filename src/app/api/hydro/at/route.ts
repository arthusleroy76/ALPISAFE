import { connection } from "next/server";
import { readAustriaHydro } from "@/features/debits-et-glace/donnees/hydro-abroad-server";
import { answerHydro } from "@/features/debits-et-glace/donnees/hydro-server";
import { providers } from "@/shared/providers";

/** Stations hydrométriques d'Autriche près d'un point : `?lat=47.05&lng=10.97`. La source reçoit un rectangle autour du point arrondi à 0,01°. */
export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const { status, body, headers } = await answerHydro(params.get("lat"), params.get("lng"), readAustriaHydro, providers.hydroAt.enabled);
  return Response.json(body, { status, headers });
}
