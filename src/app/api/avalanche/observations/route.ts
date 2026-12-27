import { connection } from "next/server";
import { readIncidents } from "@/features/meteo-avalanches/avalanches/donnees/incidents-server";
import { isIncidentRegion } from "@/features/meteo-avalanches/avalanches/logique/incidents";

/** Avalanches signalées d'une région, sans aucune donnée de personne : la demande ne porte aucune coordonnée. */
export async function GET(request: Request) {
  await connection();
  const region = new URL(request.url).searchParams.get("region");
  if (!isIncidentRegion(region)) return Response.json({ status: "failed" }, { status: 400 });
  const answer = await readIncidents(region);
  return Response.json(answer, { status: answer.status === "ok" ? 200 : 502, headers: { "cache-control": "no-store" } });
}
