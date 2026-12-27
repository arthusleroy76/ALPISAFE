import { connection } from "next/server";
import { providers } from "@/shared/providers";
import { readBolzano } from "@/features/meteo-avalanches/meteo/donnees/bolzano-server";

/** Dernières mesures des stations de la Province de Bolzano. La demande ne porte aucune coordonnée. */
export async function GET() {
  await connection();
  const answer = providers.bolzano.enabled ? await readBolzano() : null;
  const status = !answer ? 404 : answer.status === "ok" ? 200 : 502;
  return Response.json(answer ?? { status: "failed" }, { status, headers: { "cache-control": "no-store" } });
}
