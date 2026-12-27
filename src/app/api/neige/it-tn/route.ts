import { connection } from "next/server";
import { providers } from "@/shared/providers";
import { readTrentino } from "@/features/meteo-avalanches/meteo/donnees/trentino-server";

/** Dernières mesures des stations de Meteotrentino demandées par leur code. Aucune coordonnée. */
export async function GET(request: Request) {
  await connection();
  const codes = new URL(request.url).searchParams.get("stations")?.split(",") ?? [];
  const answer = providers.trentino.enabled ? await readTrentino(codes) : null;
  const status = !answer ? 404 : answer.status === "ok" ? 200 : answer.status === "refused" ? 400 : 502;
  return Response.json(answer ?? { status: "failed" }, { status, headers: { "cache-control": "no-store" } });
}
