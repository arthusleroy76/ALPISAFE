import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createTrentinoRelay } from "@/features/meteo-avalanches/meteo/donnees/trentino-server";
import list from "@/features/meteo-avalanches/meteo/donnees/trentino-stations.json";
import { parseTrentinoReading } from "@/features/meteo-avalanches/meteo/logique/trentino";

// Données fictives — ne pas utiliser pour une sortie.
const xml = readFileSync("tests/fixtures/network/trentino-station-fictive-2026-12-27.xml", "utf8");
const BASE = "https://trentino.exemple.test/service.asmx";
const [first, second] = list.stations.map((station) => station.code);
const service = () => vi.fn(async () => new Response(xml));

describe("stations de Meteotrentino", () => {
  it("lit la dernière heure du XML, heure de Rome, vent converti en km/h", () => {
    expect(parseTrentinoReading(xml)).toEqual({ measuredAt: Date.parse("2026-12-27T11:00Z") / 1000, depth: 61, air: -4.4, windKmh: 18, gustKmh: 36, windFrom: 270, times: { depth: Date.parse("2026-12-27T10:45Z") / 1000 } });
    expect(parseTrentinoReading("<html>")).toBeNull();
    expect(parseTrentinoReading("<lastData><snow_depth_list /></lastData>")).toBeNull();
  });

  it("ne demande que les codes connus, une fois toutes les dix minutes par station, sans coordonnée", async () => {
    let time = 0;
    const fetcher = service();
    const relay = createTrentinoRelay({ url: BASE, fetcher, now: () => time });
    const [answer] = await Promise.all([relay([first, second]), relay([first])]);
    expect(answer).toMatchObject({ status: "ok", partial: false });
    expect(answer.status === "ok" && answer.stations.map((s) => [s.id, s.depth])).toEqual([[first, 61], [second, 61]]);
    time += 11 * 60_000;
    await relay([first]);
    expect(fetcher.mock.calls.map((call) => (call as unknown[])[0])).toEqual([first, second, first].map((code) => `${BASE}/getLastDataOfMeteoStation?codice=${code}`));
  });

  it("date sa réponse de la plus ancienne lecture gardée, pas de la demande", async () => {
    let time = 1_000;
    const relay = createTrentinoRelay({ url: BASE, fetcher: service(), now: () => time });
    await relay([first]);
    time += 9 * 60_000;
    expect(await relay([first])).toMatchObject({ receivedAt: 1_000 });
    expect(await relay([second, first])).toMatchObject({ receivedAt: 1_000 });
    expect(await relay([second])).toMatchObject({ receivedAt: 1_000 + 9 * 60_000 });
  });

  it("refuse un code hors de la liste, plus de trois codes ou aucun", async () => {
    const fetcher = service();
    const relay = createTrentinoRelay({ url: BASE, fetcher });
    for (const codes of [[], ["T9999"], [first, "x&y=1"], list.stations.slice(0, 4).map((s) => s.code)]) {
      expect(await relay(codes)).toEqual({ status: "refused" });
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("dit la panne, ou qu'une station manque ; coupé par « off », ne demande rien", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await createTrentinoRelay({ url: BASE, fetcher: vi.fn(async () => new Response("", { status: 500 })) })([first])).toEqual({ status: "failed" });
    const half = vi.fn(async (url: string) => (url.endsWith(second) ? Promise.reject(new Error("coupé")) : new Response(xml)));
    expect(await createTrentinoRelay({ url: BASE, fetcher: half })([first, second])).toMatchObject({ status: "ok", partial: true });
    const fetcher = service();
    expect(await createTrentinoRelay({ url: "off", fetcher })([first])).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
