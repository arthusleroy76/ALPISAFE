import { connection } from "next/server";
import { readAinevaBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";
import { isAinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";

/** Bulletin AINEVA d'une région, relayé tel que lu : la demande porte un numéro de région, jamais de coordonnée. */
export async function GET(request: Request) {
  await connection();
  const region = new URL(request.url).searchParams.get("region");
  const answer = isAinevaRegion(region) ? await readAinevaBulletin[region]() : null;
  const status = answer === null ? 400 : answer.status === "ok" ? 200 : 502;
  return Response.json(answer ?? { status: "failed" }, { status, headers: { "cache-control": "no-store" } });
}
