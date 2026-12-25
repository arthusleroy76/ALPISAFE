import { askedPoint } from "@/features/webcams/logique/webcams";
import { readWebcams } from "@/features/webcams/donnees/webcams-server";

const STATUS = { ok: 200, busy: 429, failed: 502 } as const;
const headers = { "cache-control": "no-store" };

/** Webcams autour d'un point des Alpes ou des Pyrénées, relayées depuis Windy avec la clé du serveur. */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams;
  const point = askedPoint(asked.get("lat"), asked.get("lng"));
  if (!point) return Response.json({ status: "failed" }, { status: 400, headers });
  const answer = await readWebcams(point);
  return Response.json(answer, { status: STATUS[answer.status], headers });
}
