import { describe, expect, it, vi } from "vitest";
import { fetchNearbySnow } from "@/features/meteo-avalanches/meteo/donnees/snow";
import type { TyrolStation } from "@/features/meteo-avalanches/meteo/logique/tyrol";

const measuredAt = 1_800_000_000;
const now = () => (measuredAt + 600) * 1000;
const stubai = { lat: 47.0, lng: 11.1 };
const station: TyrolStation = {
  id: "1", name: "Station fictive", lat: 47.0, lng: 11.11, elevation: 2300, measuredAt, depth: 90, depthChange24: -2,
  fresh24: null, fresh72: null, air: -5, windKmh: 10, gustKmh: 20, windFrom: 180,
};
const only = { slf: false, france: false, tyrol: true, now };
const relay = (status = 200, stations = [station]) =>
  vi.fn(async () => Response.json(status === 200 ? { status: "ok", stations, receivedAt: 1, lastModified: null } : { status: "failed" }, { status }));

describe("stations du Tyrol vues du navigateur", () => {
  it("demande la liste sans coordonnée et choisit sur place les stations proches", async () => {
    const fetcher = relay();
    const answer = await fetchNearbySnow(stubai, { ...only, fetcher });
    expect(fetcher.mock.calls.map((call) => (call as unknown[])[0])).toEqual(["/api/neige/at"]);
    expect(answer.status === "ok" && answer.tyrol.map((s) => s.name)).toEqual(["Station fictive"]);
  });

  it("au-delà de 40 km : rien ; relais en panne : la source est nommée en échec", async () => {
    expect(await fetchNearbySnow({ lat: 45, lng: 6 }, { ...only, fetcher: relay() })).toEqual({ status: "none" });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await fetchNearbySnow(stubai, { ...only, fetcher: relay(502) })).toEqual({ status: "failed" });
    const mixed = vi.fn(async (path: string) =>
      path === "/api/neige/at" ? Response.json({ status: "failed" }, { status: 502 })
        : Response.json({ status: "ok", posts: [{ code: "1", label: "Poste fictif", lat: 47, lng: 11.1, elevation: 2000, measuredAt, depth: 5, fresh: null }] }));
    const answer = await fetchNearbySnow(stubai, { ...only, france: true, fetcher: mixed });
    expect(answer.status === "ok" && answer.failed).toEqual(["tyrol"]);
    vi.restoreAllMocks();
  });

  it("ne demande rien quand la source est coupée", async () => {
    const fetcher = relay();
    await fetchNearbySnow(stubai, { slf: false, france: false, fetcher });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
