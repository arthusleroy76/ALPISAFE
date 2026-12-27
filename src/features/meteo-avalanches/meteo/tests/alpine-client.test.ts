import { describe, expect, it, vi } from "vitest";
import { fetchNearbySnow } from "@/features/meteo-avalanches/meteo/donnees/snow";
import type { AlpineStation } from "@/features/meteo-avalanches/meteo/logique/alpine-stations";

// Données fictives — ne pas utiliser pour une sortie.
const measuredAt = 1_800_000_000;
const now = () => (measuredAt + 600) * 1000;
const salzburg = { lat: 47.1, lng: 12.8 };
const station: AlpineStation = {
  id: "1", name: "Station fictive", lat: 47.1, lng: 12.81, elevation: 2300, measuredAt,
  depth: 90, air: -5, windKmh: 10, gustKmh: 20, windFrom: 180,
};
const none = { slf: false, france: false, now };
const list = () => Response.json({ status: "ok", stations: [station], receivedAt: 1 });
const paths = (fetcher: ReturnType<typeof vi.fn>) => fetcher.mock.calls.map((call) => (call as unknown[])[0]);

describe("stations d'Autriche et d'Italie vues du navigateur", () => {
  it("demande la liste de GeoSphere sans coordonnée et choisit sur place", async () => {
    const fetcher = vi.fn(async () => list());
    const answer = await fetchNearbySnow(salzburg, { ...none, alpine: ["geosphere"], fetcher });
    expect(paths(fetcher)).toEqual(["/api/neige/at-geosphere"]);
    expect(answer.status === "ok" && answer.alpine.map((a) => [a.source, a.snow.map((s) => s.name)])).toEqual([["geosphere", ["Station fictive"]]]);
  });

  it("au-delà de 40 km : rien ; une source en panne n'efface pas les autres", async () => {
    const far = vi.fn(async () => list());
    expect(await fetchNearbySnow({ lat: 45, lng: 6 }, { ...none, alpine: ["geosphere"], fetcher: far })).toEqual({ status: "none" });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const mixed = vi.fn(async (path: string) =>
      path === "/api/neige/at-geosphere" ? Response.json({ status: "failed" }, { status: 502 })
        : Response.json({ status: "ok", posts: [{ code: "1", label: "Poste fictif", lat: 47.1, lng: 12.8, elevation: 2000, measuredAt, depth: 5, fresh: null }] }));
    const answer = await fetchNearbySnow(salzburg, { ...none, france: true, alpine: ["geosphere"], fetcher: mixed });
    expect(answer.status === "ok" && answer.failed).toEqual(["geosphere"]);
    vi.restoreAllMocks();
  });

  it("ne demande rien quand aucune source n'est ouverte", async () => {
    const fetcher = vi.fn(async () => list());
    await fetchNearbySnow(salzburg, { ...none, fetcher });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("relevés quotidiens du Piémont vus du navigateur", () => {
  it("un relevé de la veille n'est pas dit ancien", async () => {
    const daily = { ...station, measuredAt: measuredAt - 26 * 3600, air: null, windKmh: null, gustKmh: null, windFrom: null };
    const fetcher = vi.fn(async () => Response.json({ status: "ok", stations: [daily], receivedAt: 1 }));
    const answer = await fetchNearbySnow(salzburg, { ...none, alpine: ["piemonte"], fetcher });
    expect(fetcher.mock.calls.map((call) => (call as unknown[])[0])).toEqual(["/api/neige/it-pie"]);
    expect(answer.status === "ok" && answer.alpine[0].snow[0].notes).toEqual([]);
  });
});
