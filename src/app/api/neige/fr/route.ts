import { connection } from "next/server";
import { providers } from "@/shared/providers";
import { readNivo } from "@/features/meteo-avalanches/meteo/donnees/nivo-server";

/** Derniers relevés des postes nivo-météo de Météo-France. La demande ne porte aucune coordonnée. */
export async function GET() {
  await connection();
  const answer = providers.nivoFr.enabled ? await readNivo() : null;
  const status = !answer ? 404 : answer.status === "ok" ? 200 : 502;
  return Response.json(answer ?? { status: "failed" }, { status, headers: { "cache-control": "no-store" } });
}
