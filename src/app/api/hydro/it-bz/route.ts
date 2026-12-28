import { connection } from "next/server";
import { readBolzanoHydro } from "@/features/debits-et-glace/donnees/hydro-abroad-server";
import { answerHydro } from "@/features/debits-et-glace/donnees/hydro-server";
import { providers } from "@/shared/providers";

/** Stations de rivière de la province de Bolzano près d'un point : `?lat=46.48&lng=11.3`. La source ne reçoit aucune coordonnée. */
export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const { status, body, headers } = await answerHydro(params.get("lat"), params.get("lng"), readBolzanoHydro, providers.bolzano.enabled);
  return Response.json(body, { status, headers });
}
