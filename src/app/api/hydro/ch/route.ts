import { connection } from "next/server";
import { readSwissHydro } from "@/features/debits-et-glace/donnees/hydro-abroad-server";
import { answerHydro } from "@/features/debits-et-glace/donnees/hydro-server";
import { providers } from "@/shared/providers";

/** Stations de rivière de l'OFEV (Suisse) près d'un point : `?lat=46.68&lng=7.87`. LINDAS ne reçoit aucune coordonnée. */
export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const { status, body, headers } = await answerHydro(params.get("lat"), params.get("lng"), readSwissHydro, providers.hydroCh.enabled);
  return Response.json(body, { status, headers });
}
