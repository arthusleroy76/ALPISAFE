import { describe, expect, it, vi } from "vitest";
import { askHighPointWeather } from "@/features/itineraires/donnees/route-weather";
import type { Level } from "@/features/meteo-avalanches/meteo/logique/levels";

const line = (lat: number) => [[{ lat, lon: 6 }, { lat: lat + 0.01, lon: 6 }]];
const forecastOf = (levels: Level[]) => ({
  status: "ok" as const, askedAt: 1,
  forecast: { timezone: "Europe/Paris", times: [0], levels: levels.map((level) => ({ level, cell: { lat: level.lat, lng: level.lng }, hours: [] })) },
});

describe("météo au point haut de chaque itinéraire", () => {
  it("fait une seule demande de prévision pour tous les points, et garde les échecs de chacun", async () => {
    const elevate = vi.fn(async (lines: Array<Array<{ lat: number }>>) => (lines[0][0].lat === 46 ? { status: "failed" as const } : { status: "ok" as const, elevations: [[1000, 2000]] }));
    const forecast = vi.fn(async (levels: Level[]) => forecastOf(levels));
    const answer = await askHighPointWeather([{ key: "a", segments: line(45) }, { key: "b", segments: line(46) }, { key: "c", segments: [] }], { elevate, forecast });
    expect(forecast).toHaveBeenCalledTimes(1);
    expect(forecast.mock.calls[0][0]).toEqual([{ role: "high", lat: 45.01, lng: 6, elevation: 2000 }]);
    expect(answer.points.a).toMatchObject({ status: "ok", point: { elevation: 2000, partial: false } });
    expect(answer.points.b).toEqual({ status: "no-relief" });
    expect(answer.points.c).toEqual({ status: "no-trace" });
  });

  it("un tracé coupé ou troué rend le point haut partiel", async () => {
    const elevate = vi.fn(async () => ({ status: "ok" as const, elevations: [[1000, 2000]] }));
    const forecast = async (levels: Level[]) => forecastOf(levels);
    const answer = await askHighPointWeather([{ key: "cut", segments: line(45), incomplete: true }, { key: "full", segments: line(45) }], { elevate, forecast });
    expect(answer.points.cut).toMatchObject({ point: { partial: true } });
    expect(answer.points.full).toMatchObject({ point: { partial: false } });
  });

  it("aucun point situé : aucune demande de prévision", async () => {
    const forecast = vi.fn(async (levels: Level[]) => forecastOf(levels));
    const answer = await askHighPointWeather([{ key: "c", segments: [] }], { elevate: vi.fn(), forecast });
    expect(forecast).not.toHaveBeenCalled();
    expect(answer.points.c).toEqual({ status: "no-trace" });
  });

  it("prévision saturée ou en panne : dit par itinéraire, le point haut reste connu", async () => {
    const elevate = vi.fn(async () => ({ status: "ok" as const, elevations: [[1000, 2000]] }));
    const answer = await askHighPointWeather([{ key: "a", segments: line(45) }], { elevate, forecast: async () => ({ status: "busy" }) });
    expect(answer.points.a).toMatchObject({ status: "busy", point: { elevation: 2000 } });
  });
});
