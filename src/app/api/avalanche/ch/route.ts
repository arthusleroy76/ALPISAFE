import { connection } from "next/server";
import { readSwissBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";

/** Bulletin du SLF relayé tel que lu : la demande ne porte aucune coordonnée. */
export async function GET() {
  // Jamais figé au build : le bulletin se lit à la demande.
  await connection();
  const answer = await readSwissBulletin();
  return Response.json(answer, { status: answer.status === "ok" ? 200 : 502, headers: { "cache-control": "no-store" } });
}
