import { connection } from "next/server";
import { providers } from "@/shared/providers";
import { answerSnow, readSnow } from "@/features/meteo-avalanches/meteo/donnees/snow-server";

/**
 * Mesures de hauteur de neige du SLF relayées : sans paramètre, la liste des stations ; avec `?stations=A,B,C`, la dernière
 * hauteur de chacune. La demande ne porte aucune coordonnée.
 */
export async function GET(request: Request) {
  await connection();
  const { status, body, headers } = await answerSnow(new URL(request.url).searchParams.get("stations"), readSnow, providers.snowStations.enabled);
  return Response.json(body, { status, headers });
}
