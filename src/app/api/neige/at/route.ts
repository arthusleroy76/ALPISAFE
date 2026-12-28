import { connection } from "next/server";
import { providers } from "@/shared/providers";
import { readTyrol } from "@/features/meteo-avalanches/meteo/donnees/tyrol-server";

/** Dernières mesures des stations du Lawinenwarndienst Tirol. La demande ne porte aucune coordonnée. */
export async function GET() {
  await connection();
  const answer = providers.tyrolStations.enabled ? await readTyrol() : null;
  const status = !answer ? 404 : answer.status === "ok" ? 200 : 502;
  return Response.json(answer ?? { status: "failed" }, { status, headers: { "cache-control": "no-store" } });
}
