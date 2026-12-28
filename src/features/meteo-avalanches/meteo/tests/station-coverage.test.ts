import { describe, expect, it, vi } from "vitest";
import { fetchNearbySnow } from "@/features/meteo-avalanches/meteo/donnees/snow";
import { coversPoint } from "@/features/meteo-avalanches/meteo/logique/station-coverage";

const sources = { tyrol: true, alpine: ["geosphere", "bolzano", "piemonte", "trentino"] as const, slf: false, france: false };
const ask = async (lat: number, lng: number, status = 200) => {
  const fetcher = vi.fn(async () => Response.json(status === 200 ? { status: "ok", stations: [], receivedAt: 1 } : { status: "failed" }, { status }));
  const answer = await fetchNearbySnow({ lat, lng }, { ...sources, alpine: [...sources.alpine], fetcher });
  return { answer, paths: fetcher.mock.calls.map((call) => String((call as unknown[])[0]).split("?")[0]) };
};

describe("couverture des sources à liste entière", () => {
  it("un point des Pyrénées n'appelle aucun des cinq relais, et aucune panne n'y est annoncée", async () => {
    expect(await ask(42.8, 0.5, 502)).toEqual({ answer: { status: "none" }, paths: [] });
  });

  it("un point du Haut-Adige n'appelle pas le Piémont", async () => {
    const { paths } = await ask(46.6, 11.3);
    expect(paths.sort()).toEqual(["/api/neige/at", "/api/neige/at-geosphere", "/api/neige/it-bz", "/api/neige/it-tn"]);
  });

  it("une source reste interrogée jusqu'à 40 km de sa boîte, pas au-delà", () => {
    // Bord ouest de la boîte du Piémont : 6,7° de longitude. À 45° de latitude, 0,5° valent environ 39 km.
    expect(coversPoint("piemonte", { lat: 45, lng: 6.21 })).toBe(true);
    expect(coversPoint("piemonte", { lat: 45, lng: 6.15 })).toBe(false);
  });
});
