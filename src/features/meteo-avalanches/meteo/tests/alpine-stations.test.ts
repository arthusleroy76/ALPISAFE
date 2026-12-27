import { describe, expect, it } from "vitest";
import { describeAlpineStation, latestValues, nearestAlpineStations, type AlpineStation } from "@/features/meteo-avalanches/meteo/logique/alpine-stations";

const at = 1_800_000_000;
const station: AlpineStation = {
  id: "1", name: "Station fictive", lat: 47, lng: 11, elevation: 2000, measuredAt: at,
  depth: 50, air: -3, windKmh: null, gustKmh: null, windFrom: null,
};
const described = (changes: Partial<AlpineStation>, ageSeconds: number, daily = false, km = 3) =>
  describeAlpineStation({ station: { ...station, ...changes }, km }, (at + ageSeconds) * 1000, daily);

describe("stations d'Autriche et d'Italie : lecture commune", () => {
  it("retient la dernière valeur de chaque grandeur, à une heure au plus de la mesure la plus récente", () => {
    expect(latestValues([
      { at: at - 3601, field: "gustKmh", value: 40 },
      { at: at - 3600, field: "depth", value: 80 },
      { at: at - 600, field: "depth", value: 82 },
      { at, field: "air", value: -4 },
      { at: at + 60, field: "windKmh", value: null },
    ])).toEqual({ measuredAt: at, depth: 82, air: -4, windKmh: null, gustKmh: null, windFrom: null });
    expect(latestValues([{ at, field: "air", value: null }])).toBeNull();
  });

  it("sépare neige et vent, deux stations au plus de chaque, 40 km au plus", () => {
    const list = [
      { ...station, id: "s1" }, { ...station, id: "s2", lat: 47.01 }, { ...station, id: "s3", lat: 47.02 },
      { ...station, id: "w", depth: null, windKmh: 20 }, { ...station, id: "loin", lat: 48 },
      { ...station, id: "air", depth: null },
    ];
    const near = nearestAlpineStations(list, { lat: 47, lng: 11 });
    expect(near.snow.map((entry) => entry.station.id)).toEqual(["s1", "s2"]);
    expect(near.wind.map((entry) => entry.station.id)).toEqual(["w"]);
  });

  it("dit loin, ancienne ou périmée, sans corriger la valeur", () => {
    expect(described({}, 600)).toMatchObject({ notes: [], values: { depth: 50, air: -3 } });
    expect(described({}, 4 * 3600, false, 20).notes).toEqual(["far", "old"]);
    expect(described({}, 49 * 3600)).toMatchObject({ notes: ["expired"], values: null });
  });

  it("un relevé quotidien n'est pas signalé ancien au bout de 3 h, mais périmé après 48 h", () => {
    expect(described({}, 26 * 3600, true).notes).toEqual([]);
    expect(described({}, 49 * 3600, true).notes).toEqual(["expired"]);
  });
});
