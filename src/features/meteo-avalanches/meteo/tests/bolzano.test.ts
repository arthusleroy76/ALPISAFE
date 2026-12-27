import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createBolzanoRelay } from "@/features/meteo-avalanches/meteo/donnees/bolzano-server";
import { parseBolzanoStations } from "@/features/meteo-avalanches/meteo/logique/bolzano";

// Données fictives — ne pas utiliser pour une sortie.
const read = (name: string) => readFileSync(`tests/fixtures/network/${name}`, "utf8");
const sites = read("bolzano-stations-fictives-2026-12-27.json");
const sensors = read("bolzano-capteurs-fictifs-2026-12-27.json");
const BASE = "https://bolzano.exemple.test/meteo/v1";
const service = () => vi.fn(async (url: string) => new Response(url.endsWith("/stations") ? sites : sensors));

describe("stations de la Province de Bolzano", () => {
  it("réunit capteurs et stations, lit CET et CEST, convertit le vent et écarte un capteur en retard", () => {
    expect(parseBolzanoStations(JSON.parse(sites), JSON.parse(sensors))).toEqual([
      { id: "90000SF", name: "Fiktive Alm / Malga fittizia", lat: 46.61, lng: 11.31, elevation: 2100, measuredAt: Date.parse("2026-12-27T10:50Z") / 1000, depth: 68.8, air: -3.2, windKmh: 9, gustKmh: 36, windFrom: null, times: { depth: Date.parse("2026-12-27T10:30Z") / 1000 } },
      { id: "90001SF", name: "Fiktiver Gipfel", lat: 46.59, lng: 11.29, elevation: 2900, measuredAt: Date.parse("2026-07-27T09:50Z") / 1000, depth: null, air: null, windKmh: 18, gustKmh: null, windFrom: null },
    ]);
    expect(parseBolzanoStations({}, [])).toBeNull();
    expect(parseBolzanoStations(JSON.parse(sites), {})).toBeNull();
  });

  it("lit les capteurs toutes les dix minutes, la liste des stations une fois par jour, sans coordonnée", async () => {
    let time = 0;
    const fetcher = service();
    const relay = createBolzanoRelay({ url: BASE, fetcher, now: () => time });
    await Promise.all([relay(), relay()]);
    time += 11 * 60_000;
    await relay();
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`${BASE}/stations`, `${BASE}/sensors`, `${BASE}/sensors`]);
  });

  it("dit la panne ; coupé par « off », ne demande rien", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await createBolzanoRelay({ url: BASE, fetcher: vi.fn(async () => new Response("<html>")) })()).toEqual({ status: "failed" });
    const fetcher = service();
    expect(await createBolzanoRelay({ url: "off", fetcher })()).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
