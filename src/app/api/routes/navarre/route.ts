import { connection } from "next/server";
import { navarreRelay } from "@/features/routes-et-cols/donnees/navarre-server";

/** Incidents routiers de toute la Navarre : aucun paramètre, donc aucun point de la personne. */
export async function GET() {
  await connection();
  const body = await navarreRelay.read();
  return Response.json(body, { status: body.status === "failed" ? 502 : 200, headers: { "cache-control": "no-store" } });
}
