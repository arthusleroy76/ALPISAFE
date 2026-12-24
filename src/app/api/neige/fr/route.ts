import { connection } from "next/server";
import { providers } from "@/providers";
import { readNivo } from "@/lib/nivo-server";

/** Derniers relevés des postes nivo-météo de Météo-France. La demande ne porte aucune coordonnée. */
export async function GET() {
  await connection();
  const answer = providers.nivoFr.enabled ? await readNivo() : null;
  const status = !answer ? 404 : answer.status === "ok" ? 200 : 502;
  return Response.json(answer ?? { status: "failed" }, { status, headers: { "cache-control": "no-store" } });
}
