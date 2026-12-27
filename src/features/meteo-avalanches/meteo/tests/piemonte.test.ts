import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createPiemonteRelay } from "@/features/meteo-avalanches/meteo/donnees/piemonte-server";
import { parsePiemonteStations } from "@/features/meteo-avalanches/meteo/logique/piemonte";

// Données fictives — ne pas utiliser pour une sortie.
const read = (name: string) => readFileSync(`tests/fixtures/network/${name}`, "utf8");
const registry = read("piemonte-stations-fictives-2026-12-27.json");
const snow = read("piemonte-neige-fictive-2026-12-27.json");
const BASE = "https://piemonte.exemple.test/api_realtime";
const service = () => vi.fn(async (url: string) => new Response(url.endsWith("/pie_anag") ? registry : snow));

describe("stations de neige d'Arpa Piemonte", () => {
  it("garde le dernier relevé validé de chaque station connue, sans rien ajouter", () => {
    const empty = { air: null, windKmh: null, gustKmh: null, windFrom: null };
    expect(parsePiemonteStations(JSON.parse(registry), JSON.parse(snow))).toEqual([
      { ...empty, id: "900", name: "COLLE FITTIZIO", lat: 45.21, lng: 7.11, elevation: 2305, depth: 43, measuredAt: Date.parse("2026-12-27T07:00Z") / 1000 },
      { ...empty, id: "901", name: "ALPE MUTA", lat: 45.19, lng: 7.09, elevation: 1800, depth: 12, measuredAt: Date.parse("2026-12-26T07:00Z") / 1000 },
    ]);
    expect(parsePiemonteStations({}, [])).toBeNull();
  });

  it("un dernier relevé négatif ne se remplace pas par celui de la veille", () => {
    const readings = [["26", 12], ["27", -1]].map(([day, depth]) => ({ station_code: "900", date: `2026-12-${day}T08:00:00+01:00`, validated_snow_height: depth }));
    expect(parsePiemonteStations(JSON.parse(registry), readings)).toEqual([]);
  });

  it("lit les hauteurs toutes les dix minutes au plus, la liste une fois par jour, sans coordonnée", async () => {
    let time = 0;
    const fetcher = service();
    const relay = createPiemonteRelay({ url: BASE, fetcher, now: () => time });
    await Promise.all([relay(), relay()]);
    time += 11 * 60_000;
    await relay();
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`${BASE}/pie_anag`, `${BASE}/pie_neve`, `${BASE}/pie_neve`]);
  });

  it("dit la panne ; coupé par « off », ne demande rien", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await createPiemonteRelay({ url: BASE, fetcher: vi.fn(async () => new Response("", { status: 503 })) })()).toEqual({ status: "failed" });
    const fetcher = service();
    expect(await createPiemonteRelay({ url: "off", fetcher })()).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
