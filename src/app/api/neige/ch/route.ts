import { connection } from "next/server";
import { readSnow } from "@/lib/snow-server";

const headers = { "cache-control": "no-store" };

/**
 * Mesures de hauteur de neige du SLF relayées : sans paramètre, la liste des stations ; avec `?stations=A,B,C`, la dernière
 * hauteur de chacune. La demande ne porte aucune coordonnée.
 */
export async function GET(request: Request) {
  await connection();
  const raw = new URL(request.url).searchParams.get("stations");
  const answer = raw === null ? await readSnow.stations() : await readSnow.readings(raw.split(",").filter(Boolean));
  return Response.json(answer, { status: answer.status === "ok" ? 200 : 502, headers });
}
