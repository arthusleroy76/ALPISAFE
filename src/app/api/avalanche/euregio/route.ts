import { connection } from "next/server";
import { readEuregioBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";

/** Bulletin de l'Euregio et de Carinthie relayé tel que lu : la demande ne porte aucune coordonnée. */
export async function GET() {
  // Jamais figé au build : le bulletin se lit à la demande.
  await connection();
  const answer = await readEuregioBulletin();
  return Response.json(answer, { status: answer.status === "ok" ? 200 : 502, headers: { "cache-control": "no-store" } });
}
