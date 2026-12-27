import { connection } from "next/server";
import { providers } from "@/shared/providers";
import { readPiemonte } from "@/features/meteo-avalanches/meteo/donnees/piemonte-server";

/** Derniers relevés de neige d'Arpa Piemonte. La demande ne porte aucune coordonnée. */
export async function GET() {
  await connection();
  const answer = providers.piemonte.enabled ? await readPiemonte() : null;
  const status = !answer ? 404 : answer.status === "ok" ? 200 : 502;
  return Response.json(answer ?? { status: "failed" }, { status, headers: { "cache-control": "no-store" } });
}
