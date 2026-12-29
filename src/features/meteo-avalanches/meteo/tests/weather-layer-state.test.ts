import { describe, expect, it } from "vitest";
import type { RainviewerAnswer } from "@/features/meteo-avalanches/meteo/donnees/rainviewer";
import { availableWeatherLayers, layerStart, layerTiles, layerTimes } from "@/features/meteo-avalanches/meteo/logique/layer-state";
import { dwdFrames, eumetviewFrames, gibsFrames, weatherLayerById } from "@/features/meteo-avalanches/meteo/logique/layers";
import { createProviders } from "@/shared/providers";

const NOW = new Date("2026-12-29T10:35:00Z");
const RADAR: RainviewerAnswer = { status: "ok", host: "https://tilecache.rainviewer.com", frames: [{ time: 100, path: "/v2/radar/1" }, { time: 700, path: "/v2/radar/2" }] };
const providers = createProviders({});

describe("couches proposées", () => {
  const ids = (env: Record<string, string>) => availableWeatherLayers(createProviders(env)).map((layer) => layer.id);
  it("les sept quand aucun service n'est coupé", () => {
    expect(ids({})).toEqual(["clouds", "snowcover", "radar", "rain", "snow", "wind", "temp"]);
  });
  it("retire les couches d'un service coupé par configuration", () => {
    expect(ids({ NEXT_PUBLIC_RAINVIEWER_URL: "off" })).not.toContain("radar");
    expect(ids({ NEXT_PUBLIC_DWD_WMS_URL: "off" })).toEqual(["clouds", "snowcover", "radar"]);
    expect(ids({ NEXT_PUBLIC_EUMETVIEW_WMS_URL: "off", NEXT_PUBLIC_GIBS_WMTS_URL: "off" })).toEqual(["radar", "rain", "snow", "wind", "temp"]);
  });
  it("aucune quand tout est coupé", () => {
    expect(ids({ NEXT_PUBLIC_RAINVIEWER_URL: "off", NEXT_PUBLIC_DWD_WMS_URL: "off", NEXT_PUBLIC_EUMETVIEW_WMS_URL: "off", NEXT_PUBLIC_GIBS_WMTS_URL: "off" })).toEqual([]);
  });
});

describe("images d'une couche au moment du choix", () => {
  it("prévision : 24 heures, ouverte sur la première", () => {
    expect(layerStart("dwd", NOW)).toEqual({ frames: dwdFrames(NOW), index: 0 });
  });
  it("nuages : ouverts sur l'image la plus récente", () => {
    expect(layerStart("eumetsat", NOW)).toEqual({ frames: eumetviewFrames(NOW), index: 12 });
  });
  it("neige : ouverte sur la veille", () => {
    expect(layerStart("gibs", NOW)).toEqual({ frames: gibsFrames(NOW), index: 4 });
  });
  it("radar et aucune : pas d'heures avant la réponse du service", () => {
    expect(layerStart("rainviewer", NOW)).toEqual({ frames: [], index: 0 });
    expect(layerStart(null, NOW)).toEqual({ frames: [], index: 0 });
  });
});

describe("heures et adresse des tuiles", () => {
  it("radar : heures et tuiles viennent de la réponse du service, en millisecondes", () => {
    const radar = weatherLayerById("radar");
    expect(layerTimes(radar, [], RADAR)).toEqual([100_000, 700_000]);
    expect(layerTiles(radar, [], 1, RADAR, providers)).toBe("https://tilecache.rainviewer.com/v2/radar/2/256/{z}/{x}/{y}/2/1_1.png");
  });
  it("radar en panne ou pas encore lu : ni heure ni tuile", () => {
    const radar = weatherLayerById("radar");
    for (const answer of [null, { status: "failed" } as const]) {
      expect(layerTimes(radar, [], answer)).toEqual([]);
      expect(layerTiles(radar, [], 0, answer, providers)).toBeNull();
    }
  });
  it("prévision : l'heure affichée est celle demandée au DWD", () => {
    const rain = weatherLayerById("rain");
    const { frames } = layerStart("dwd", NOW);
    expect(layerTimes(rain, frames, null)[1]).toBe(Date.parse(frames[1]));
    expect(layerTiles(rain, frames, 1, null, providers)).toContain(`time=${frames[1]}`);
  });
  it("aucune couche : rien", () => {
    expect(layerTimes(null, ["2026-12-29T10:00:00Z"], RADAR)).toEqual([]);
    expect(layerTiles(null, ["2026-12-29T10:00:00Z"], 0, RADAR, providers)).toBeNull();
  });
});
