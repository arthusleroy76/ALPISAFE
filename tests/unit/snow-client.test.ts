import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { fetchNearbySnow } from "@/lib/snow";
import { parseSnowReading, parseSnowStations } from "@/domain/weather/snow";

const file = (name: string) => JSON.parse(readFileSync(`tests/fixtures/network/${name}`, "utf8")) as unknown;
const stations = parseSnowStations(file("slf-stations-enregistre-2026-12-21.json"))!;
const reading = parseSnowReading(file("slf-dav2-mesures-enregistre-2026-12-21.json"), "DAV2")!;
const davos = { lat: 46.6989, lng: 9.8194 };
const at = (reading.measuredAt! + 600) * 1000;

function relay(failReadings = false, none = false) {
  return vi.fn(async (path: string) => {
    const url = new URL(path, "https://alpisafe.test");
    if (!url.searchParams.has("stations")) return Response.json({ status: "ok", stations: none ? [] : stations, receivedAt: 1 });
    if (failReadings) return Response.json({ status: "failed" }, { status: 502 });
    const codes = url.searchParams.get("stations")!.split(",");
    return Response.json({ status: "ok", readings: codes.map((code) => ({ ...reading, code })), receivedAt: 2 });
  });
}

describe("fetchNearbySnow, réponse malformée", () => {
  const answering = (list: unknown, readings: unknown = { status: "ok", readings: [] }) =>
    vi.fn(async (path: string) => Response.json(new URL(path, "https://alpisafe.test").searchParams.has("stations") ? readings : list));
  it("échoue proprement quand la liste n'est pas une liste", async () => {
    expect(await fetchNearbySnow(davos, { fetcher: answering({ status: "ok", stations: "x" }) })).toEqual({ status: "failed" });
    expect(await fetchNearbySnow(davos, { fetcher: answering({ status: "ok" }) })).toEqual({ status: "failed" });
  });
  it("échoue proprement quand les mesures ne sont pas une liste de lignes lisibles", async () => {
    const list = { status: "ok", stations, receivedAt: 1 };
    expect(await fetchNearbySnow(davos, { fetcher: answering(list, { status: "ok", readings: {} }) })).toEqual({ status: "failed" });
    expect(await fetchNearbySnow(davos, { fetcher: answering(list, { status: "ok", readings: [null, 3] }) })).toEqual({ status: "failed" });
  });
  it("échoue proprement quand la réponse n'est pas du JSON", async () => {
    expect(await fetchNearbySnow(davos, { fetcher: vi.fn(async () => new Response("<html>", { status: 200 })) })).toEqual({ status: "failed" });
  });
});

describe("fetchNearbySnow", () => {
  it("demande la liste puis les codes des stations proches, sans coordonnées", async () => {
    const fetcher = relay();
    const answer = await fetchNearbySnow(davos, { fetcher, now: () => at });
    expect(answer.status).toBe("ok");
    if (answer.status !== "ok") return;
    expect(answer.stations[0]).toMatchObject({ code: "DAV2", depth: 68.63, notes: [] });
    expect(fetcher).toHaveBeenCalledTimes(2);
    for (const [path] of fetcher.mock.calls) expect(path).not.toMatch(/lat|lng|46\.6|9\.8/);
    expect(fetcher.mock.calls[1][0]).toMatch(/^\/api\/neige\/ch\?stations=DAV2/);
  });
  it("dit qu'aucune station n'est assez proche, sans rien demander de plus", async () => {
    const fetcher = relay();
    expect(await fetchNearbySnow({ lat: 45.9237, lng: 6.8694 }, { fetcher })).toEqual({ status: "none" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("distingue la panne d'une absence de station", async () => {
    expect(await fetchNearbySnow(davos, { fetcher: relay(true) })).toEqual({ status: "failed" });
    expect(await fetchNearbySnow(davos, { fetcher: relay(false, true) })).toEqual({ status: "none" });
    expect(await fetchNearbySnow(davos, { fetcher: vi.fn(async () => { throw new Error("réseau"); }) })).toEqual({ status: "failed" });
  });
});
