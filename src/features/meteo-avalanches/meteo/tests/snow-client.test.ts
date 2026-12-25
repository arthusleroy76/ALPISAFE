import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { fetchNearbySnow } from "@/features/meteo-avalanches/meteo/donnees/snow";
import { parseSnowReading, parseSnowStations } from "@/features/meteo-avalanches/meteo/logique/snow";

const file = (name: string) => JSON.parse(readFileSync(`tests/fixtures/network/${name}`, "utf8")) as unknown;
const stations = parseSnowStations(file("slf-stations-enregistre-2026-12-21.json"))!;
const reading = parseSnowReading(file("slf-dav2-mesures-enregistre-2026-12-21.json"), "DAV2")!;
const davos = { lat: 46.6989, lng: 9.8194 };
const at = (reading.measuredAt! + 600) * 1000;

const tignes = { code: "7904", label: "Poste fictif", lat: 45.92, lng: 6.87, elevation: 2080, measuredAt: reading.measuredAt, depth: 86, fresh: null };
const chamonix = { lat: 45.9237, lng: 6.8694 };

function relay(failReadings = false, none = false, down: string[] = []) {
  return vi.fn(async (path: string) => {
    const url = new URL(path, "https://alpisafe.test");
    if (down.includes(url.pathname)) return Response.json({ status: "failed" }, { status: 502 });
    if (url.pathname === "/api/neige/fr") return Response.json({ status: "ok", posts: none ? [] : [tignes], receivedAt: 3 });
    if (url.pathname === "/api/neige/ch/releves") return Response.json({ status: "ok", posts: [], receivedAt: 4 });
    if (!url.searchParams.has("stations")) return Response.json({ status: "ok", stations: none ? [] : stations, receivedAt: 1 });
    if (failReadings) return Response.json({ status: "failed" }, { status: 502 });
    const codes = url.searchParams.get("stations")!.split(",");
    return Response.json({ status: "ok", readings: codes.map((code) => ({ ...reading, code })), receivedAt: 2 });
  });
}

const slfOnly = { france: false };
const readingCalls = (fetcher: ReturnType<typeof relay>) => fetcher.mock.calls.map(([path]) => path).filter((path) => path.includes("stations="));

describe("fetchNearbySnow, réponse malformée", () => {
  const answering = (list: unknown, readings: unknown = { status: "ok", readings: [] }) =>
    vi.fn(async (path: string) => {
      if (path === "/api/neige/ch/releves") return Response.json({ status: "failed" }, { status: 502 });
      return Response.json(path.includes("stations=") ? readings : list);
    });
  it("échoue proprement quand la liste n'est pas une liste", async () => {
    expect(await fetchNearbySnow(davos, { ...slfOnly, fetcher: answering({ status: "ok", stations: "x" }) })).toEqual({ status: "failed" });
    expect(await fetchNearbySnow(davos, { ...slfOnly, fetcher: answering({ status: "ok" }) })).toEqual({ status: "failed" });
  });
  it("échoue proprement quand les mesures ne sont pas une liste de lignes lisibles", async () => {
    const list = { status: "ok", stations, receivedAt: 1 };
    expect(await fetchNearbySnow(davos, { ...slfOnly, fetcher: answering(list, { status: "ok", readings: {} }) })).toEqual({ status: "failed" });
    expect(await fetchNearbySnow(davos, { ...slfOnly, fetcher: answering(list, { status: "ok", readings: [null, 3] }) })).toEqual({ status: "failed" });
  });
  it("échoue proprement quand la réponse n'est pas du JSON", async () => {
    expect(await fetchNearbySnow(davos, { fetcher: vi.fn(async () => new Response("<html>", { status: 200 })) })).toEqual({ status: "failed" });
  });
});

describe("fetchNearbySnow", () => {
  it("demande les listes puis les codes des stations proches, sans coordonnées", async () => {
    const fetcher = relay();
    const answer = await fetchNearbySnow(davos, { fetcher, now: () => at });
    expect(answer.status).toBe("ok");
    if (answer.status !== "ok") return;
    expect(answer.stations[0]).toMatchObject({ code: "DAV2", depth: 68.63, notes: [] });
    expect(answer.french).toEqual([]);
    expect(answer.failed).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(4);
    for (const [path] of fetcher.mock.calls) expect(path).not.toMatch(/lat|lng|46\.6|9\.8/);
    expect(readingCalls(fetcher)[0]).toMatch(/^\/api\/neige\/ch\?stations=DAV2/);
  });
  it("rend les postes français proches d'un point", async () => {
    const answer = await fetchNearbySnow(chamonix, { fetcher: relay(), now: () => at });
    expect(answer.status === "ok" && answer.french.map((n) => n.post.code)).toEqual(["7904"]);
    expect(answer.status === "ok" && answer.stations).toEqual([]);
  });
  it("dit qu'aucun poste n'est assez proche, sans demander de mesures", async () => {
    const fetcher = relay(false, true);
    expect(await fetchNearbySnow(chamonix, { fetcher })).toEqual({ status: "none" });
    expect(readingCalls(fetcher)).toEqual([]);
  });
  it("garde ce qui répond et nomme la source en panne", async () => {
    const answer = await fetchNearbySnow(davos, { fetcher: relay(false, false, ["/api/neige/fr"]), now: () => at });
    expect(answer.status === "ok" && answer.failed).toEqual(["france"]);
    expect(answer.status === "ok" && answer.stations.length).toBeGreaterThan(0);
    const readings = await fetchNearbySnow(chamonix, { fetcher: relay(false, false, ["/api/neige/ch"]), now: () => at });
    expect(readings.status === "ok" && readings.failed).toEqual(["stations"]);
  });
  it("distingue la panne d'une absence de station", async () => {
    expect(await fetchNearbySnow(davos, { ...slfOnly, fetcher: relay(true, false, ["/api/neige/ch/releves"]) })).toEqual({ status: "failed" });
    expect(await fetchNearbySnow(davos, { fetcher: vi.fn(async () => { throw new Error("réseau"); }) })).toEqual({ status: "failed" });
  });
  it("ne demande rien à une source coupée", async () => {
    const fetcher = relay();
    await fetchNearbySnow(chamonix, { fetcher, slf: false, now: () => at });
    expect(fetcher.mock.calls.map(([path]) => path)).toEqual(["/api/neige/fr"]);
  });
});
