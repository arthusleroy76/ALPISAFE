import { connection } from "next/server";
import { answerHydro } from "@/features/debits-et-glace/donnees/hydro-server";
import { readVigilance } from "@/features/debits-et-glace/donnees/vigilance-server";
import { providers } from "@/shared/providers";

/** Vigilance crues des tronçons de Vigicrues proches d'un point : `?lat=45.21&lng=6.72`. Vigicrues ne reçoit aucune coordonnée. */
export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const { status, body, headers } = await answerHydro(params.get("lat"), params.get("lng"), readVigilance, providers.vigicrues.enabled);
  return Response.json(body, { status, headers });
}
