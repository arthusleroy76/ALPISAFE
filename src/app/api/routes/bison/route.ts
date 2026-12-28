import { connection } from "next/server";
import { bisonRelay } from "@/features/routes-et-cols/donnees/bison-server";
import { providers } from "@/shared/providers";

/** Événements routiers de Bison Futé, pour toute la France : aucun paramètre, donc aucun point de la personne. */
export async function GET() {
  await connection();
  if (!providers.bisonFute.enabled) return Response.json({ status: "failed" }, { status: 404 });
  const body = await bisonRelay.read();
  return Response.json(body, { status: body.status === "ok" ? 200 : 502, headers: { "cache-control": "no-store" } });
}
