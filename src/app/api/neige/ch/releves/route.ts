import { connection } from "next/server";
import { providers } from "@/shared/providers";
import { readSnow } from "@/features/meteo-avalanches/meteo/donnees/snow-server";

/** Derniers relevés à la main des sites de mesure du SLF. La demande ne porte aucune coordonnée. */
export async function GET() {
  await connection();
  const answer = providers.snowStations.enabled ? await readSnow.plots() : null;
  const status = !answer ? 404 : answer.status === "ok" ? 200 : 502;
  return Response.json(answer ?? { status: "failed" }, { status, headers: { "cache-control": "no-store" } });
}
