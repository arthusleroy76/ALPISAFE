import { officialServer } from "@/features/itineraires/donnees/official-server";

const STATUS = { ok: 200, busy: 429, failed: 502 } as const;
const headers = { "cache-control": "no-store" };
const refused = () => Response.json({ status: "failed" }, { status: 400, headers });
/** La recherche couvre environ 10 km : un rectangle bien plus grand ne vient pas d'AlpiSafe. */
const MAX_SPAN = 0.5;

function boxOf(value: string | null) {
  const box = value?.split(",").map(Number);
  if (!box || box.length !== 4 || !box.every(Number.isFinite)) return null;
  const [west, south, east, north] = box;
  return west < east && south < north && east - west <= MAX_SPAN && north - south <= MAX_SPAN && Math.abs(south) <= 90 && Math.abs(west) <= 180
    ? ([west, south, east, north] as [number, number, number, number])
    : null;
}

/**
 * Sentiers officiels relayés. `?source=paca|hg&bbox=` : liste d'une zone ; `?source=paca&id=` et `?source=hg&name=` : une fiche.
 */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams;
  const source = asked.get("source");
  if (source !== "paca" && source !== "hg") return refused();
  const id = asked.get("id");
  const name = asked.get("name");
  let answer;
  if (source === "paca" && id !== null) {
    if (!/^[1-9]\d{8}$/.test(id)) return refused();
    answer = await officialServer.pacaRoute(Number(id));
  } else if (source === "hg" && name !== null) {
    if (!name || name.length > 200 || /[\u0000-\u001f]/.test(name)) return refused();
    answer = await officialServer.hgRoute(name);
  } else {
    const box = boxOf(asked.get("bbox"));
    if (!box) return refused();
    answer = await officialServer.list(source, box);
  }
  return Response.json(answer, { status: STATUS[answer.status], headers });
}
