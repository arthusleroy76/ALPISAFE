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
  it("un relevé de la veille est dit d'hier, pas ancien", async () => {
    const daily = { ...station, measuredAt: measuredAt - 26 * 3600, air: null, windKmh: null, gustKmh: null, windFrom: null };
    const susa = { lat: 45.2, lng: 7.1 };
    const fetcher = vi.fn(async () => Response.json({ status: "ok", stations: [{ ...daily, ...susa }], receivedAt: 1 }));
    const answer = await fetchNearbySnow(susa, { ...none, alpine: ["piemonte"], fetcher });
    expect(fetcher.mock.calls.map((call) => (call as unknown[])[0])).toEqual(["/api/neige/it-pie"]);
    expect(answer.status === "ok" && answer.alpine[0].snow[0].notes).toEqual(["yesterday"]);
  });
});

describe("stations du Trentin vues du navigateur", () => {
  it("demande trois codes et affiche les deux retenues : une station à jour passe devant des muettes plus proches", async () => {
    const at = (id: string, lat: number, age: number) => ({ ...station, id, lat, lng: 10.715, measuredAt: measuredAt - age });
    const stations = [at("muette-1", 46.424, 49 * 3600), at("muette-2", 46.43, 50 * 3600), at("a-jour", 46.45, 0)];
    const fetcher = vi.fn(async () => Response.json({ status: "ok", stations, partial: false, receivedAt: 1 }));
    const answer = await fetchNearbySnow({ lat: 46.423, lng: 10.715 }, { ...none, alpine: ["trentino"], fetcher });
    expect(answer.status === "ok" && answer.alpine[0].snow.map((s) => s.id)).toEqual(["a-jour", "muette-1"]);
  });

  it("n'envoie que les codes des stations proches, et rien quand le point est loin", async () => {
    const trento = { lat: 46.423, lng: 10.715 };
    const fetcher = vi.fn(async () => Response.json({ status: "ok", stations: [{ ...station, lat: 46.42, lng: 10.72 }], partial: true, receivedAt: 1 }));
    const answer = await fetchNearbySnow(trento, { ...none, alpine: ["trentino"], fetcher });
    const paths = fetcher.mock.calls.map((call) => (call as unknown[])[0] as string);
    expect(paths).toHaveLength(1);
    expect(paths[0]).toMatch(/^\/api\/neige\/it-tn\?stations=T0066(,T\d{4}){2}$/);
    expect(answer.status === "ok" && answer.failed).toEqual(["trentino"]);
    expect(answer.status === "ok" && answer.alpine[0].snow).toHaveLength(1);
    fetcher.mockClear();
    expect(await fetchNearbySnow({ lat: 45, lng: 6 }, { ...none, alpine: ["trentino"], fetcher })).toEqual({ status: "none" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
