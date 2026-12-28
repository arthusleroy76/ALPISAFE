import { connection } from "next/server";
import { readAranBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";

/** Bulletin du Val d'Aran (Lauegi) relayé tel que lu : la demande ne porte aucune coordonnée. */
export async function GET() {
  // Jamais figé au build : le bulletin se lit à la demande.
  await connection();
  const answer = await readAranBulletin();
  return Response.json(answer, { status: answer.status === "ok" ? 200 : 502, headers: { "cache-control": "no-store" } });
}
