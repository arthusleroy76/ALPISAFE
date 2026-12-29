import { connection } from "next/server";
import { readWarnings } from "@/features/vigilances/donnees/vigilance-server";
import { MAX_DEPARTMENTS } from "@/features/vigilances/logique/departments";

/** Vigilances de Météo-France de quelques départements : `?dep=73,38`. MeteoAlarm ne reçoit rien de la demande. */
export async function GET(request: Request) {
  await connection();
  const codes = (new URL(request.url).searchParams.get("dep") ?? "").split(",");
  if (codes.length > MAX_DEPARTMENTS || !codes.every((code) => /^(\d{2}|2[AB])$/.test(code))) {
    return Response.json({ status: "failed" }, { status: 400 });
  }
  const answer = await readWarnings(codes);
  return Response.json(answer, { status: answer.status === "ok" ? 200 : 502, headers: { "Cache-Control": "no-store" } });
}
