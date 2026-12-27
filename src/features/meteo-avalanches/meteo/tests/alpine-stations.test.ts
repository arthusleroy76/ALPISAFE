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
    ])).toEqual({ measuredAt: at, depth: 82, air: -4, windKmh: null, gustKmh: null, windFrom: null, times: { depth: at - 600 } });
    expect(latestValues([{ at, field: "air", value: null }])).toBeNull();
  });

  it("date la valeur en retard sur la mesure la plus récente de la station", () => {
    expect(latestValues([
      { at, field: "depth", value: 61 }, { at: at - 2700, field: "gustKmh", value: 45 }, { at, field: "air", value: -4 },
    ])).toMatchObject({ measuredAt: at, gustKmh: 45, times: { gustKmh: at - 2700 } });
    expect(latestValues([{ at, field: "depth", value: 61 }])).not.toHaveProperty("times");
  });

  it("un dernier relevé de neige négatif ne se remplace jamais par un plus ancien, et ne vaut pas zéro", () => {
    const read = latestValues([{ at: at - 600, field: "depth", value: 5 }, { at, field: "depth", value: -1 }, { at, field: "windKmh", value: 12 }]);
    expect(read).toMatchObject({ depth: null, noDepth: true, windKmh: 12 });
    expect(latestValues([{ at, field: "depth", value: -0.04 }])).toMatchObject({ depth: null, noDepth: true });
    expect(latestValues([{ at, field: "windKmh", value: 12 }, { at, field: "depth", value: null }])).not.toHaveProperty("noDepth");
  });

  it("une station muette depuis plus de 48 h passe derrière une station à jour plus lointaine", () => {
    const list = [
      { ...station, id: "muette", lat: 47.001, measuredAt: at - 49 * 3600 }, { ...station, id: "a", lat: 47.05 }, { ...station, id: "b", lat: 47.1 },
    ];
    expect(nearestAlpineStations(list, { lat: 47, lng: 11 }, at * 1000).snow.map((e) => e.station.id)).toEqual(["a", "b"]);
  });

  it("sépare neige et vent, deux stations au plus de chaque, 40 km au plus", () => {
    const list = [
      { ...station, id: "s1" }, { ...station, id: "s2", lat: 47.01 }, { ...station, id: "s3", lat: 47.02 },
      { ...station, id: "w", depth: null, windKmh: 20 }, { ...station, id: "loin", lat: 48 },
      { ...station, id: "air", depth: null },
    ];
    const near = nearestAlpineStations(list, { lat: 47, lng: 11 }, at * 1000);
    expect(near.snow.map((entry) => entry.station.id)).toEqual(["s1", "s2"]);
    expect(near.wind.map((entry) => entry.station.id)).toEqual(["w"]);
  });

  it("dit loin, ancienne ou périmée, sans corriger la valeur", () => {
    expect(described({}, 600)).toMatchObject({ notes: [], values: { depth: 50, air: -3 } });
    expect(described({}, 4 * 3600, false, 20).notes).toEqual(["far", "old"]);
    expect(described({}, 49 * 3600)).toMatchObject({ notes: ["expired"], values: null });
  });

  it.each([
    ["le jour même à 23 h 59", "2026-12-27T23:59+01:00", []],
    ["la veille, juste après minuit", "2026-12-28T00:01+01:00", ["yesterday"]],
    ["la veille, avant le relevé de 8 h", "2026-12-28T07:59+01:00", ["yesterday"]],
    ["l'avant-veille, juste après minuit", "2026-12-29T00:01+01:00", ["day-before"]],
    ["l'avant-veille, à 7 h 59", "2026-12-29T07:59+01:00", ["day-before"]],
    ["plus de 48 h", "2026-12-29T08:01+01:00", ["expired"]],
  ])("relevé quotidien du Piémont, jour italien : %s", (_, now, notes) => {
    const measuredAt = Date.parse("2026-12-27T08:00+01:00") / 1000;
    expect(describeAlpineStation({ station: { ...station, measuredAt }, km: 3 }, Date.parse(now), true).notes).toEqual(notes);
  });
});
