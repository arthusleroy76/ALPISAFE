import { connection } from "next/server";
import { providers } from "@/shared/providers";
import { readGeosphere } from "@/features/meteo-avalanches/meteo/donnees/geosphere-server";

/** Dernières mesures des stations TAWES de GeoSphere Austria. La demande ne porte aucune coordonnée. */
export async function GET() {
  await connection();
  const answer = providers.geosphere.enabled ? await readGeosphere() : null;
  const status = !answer ? 404 : answer.status === "ok" ? 200 : 502;
  return Response.json(answer ?? { status: "failed" }, { status, headers: { "cache-control": "no-store" } });
}
