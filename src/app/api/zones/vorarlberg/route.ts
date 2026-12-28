import { connection } from "next/server";
import { vorarlbergRelay } from "@/features/zones-protegees/donnees/vorarlberg-server";
import { providers } from "@/shared/providers";

const noStore = { "cache-control": "no-store" };

/** Zones de repos de la faune du Vorarlberg (VoGIS), couche entière, sans paramètre : aucun point ne passe par ici. */
export async function GET() {
  await connection();
  if (!providers.zones.vorarlberg.enabled) return Response.json({ status: "failed" }, { status: 404, headers: noStore });
  const layer = await vorarlbergRelay.read();
  return layer ? Response.json(layer, { headers: noStore }) : Response.json({ status: "failed" }, { status: 502, headers: noStore });
}
