import { connection } from "next/server";
import { massifById } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { readFrenchBulletin } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";

/** Bulletin de Météo-France d'un massif, relayé tel que lu : la demande ne porte que le numéro du massif. */
export async function GET(request: Request) {
  // Jamais figé au build : le bulletin se lit à la demande.
  await connection();
  const raw = new URL(request.url).searchParams.get("massif") ?? "";
  const massif = /^\d{1,3}$/.test(raw) ? Number(raw) : NaN;
  if (!massifById(massif)) return Response.json({ status: "failed" }, { status: 400, headers: { "cache-control": "no-store" } });
  const answer = await readFrenchBulletin(massif);
  return Response.json(answer, { status: answer.status === "failed" ? 502 : 200, headers: { "cache-control": "no-store" } });
}
