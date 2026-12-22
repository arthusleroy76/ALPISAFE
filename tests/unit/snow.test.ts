import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { levelsUrl, parseLevels, type Level } from "@/domain/weather/levels";
import {
  describeSnowStation, modelSnowDepth, nearestSnowStations, parseSnowReading, parseSnowStations, SNOW_FAR_KM, SNOW_MAX_KM, SNOW_OLD_SECONDS, SNOW_EXPIRED_SECONDS,
} from "@/domain/weather/snow";

const read = (name: string) => JSON.parse(readFileSync(`tests/fixtures/network/${name}`, "utf8")) as unknown;
const stationsRaw = read("slf-stations-enregistre-2026-12-21.json");
const dav2Raw = read("slf-dav2-mesures-enregistre-2026-12-21.json");
const modelRaw = read("open-meteo-etages-neige-enregistre-2026-12-21.json");
const davos = { lat: 46.6989, lng: 9.8194 };

describe("parseSnowStations (liste enregistrée le 21/12/2026)", () => {
  it("ne garde que les stations qui mesurent la neige au sol", () => {
    const stations = parseSnowStations(stationsRaw)!;
    expect(stations.map((s) => s.code).sort()).toEqual(["ADE2", "ALB2", "DAV2", "MUT2", "TUM2"]);
    expect(stations.find((s) => s.code === "DAV2")).toEqual({ code: "DAV2", label: "Bärentälli", lat: 46.6988884749, lng: 9.8194108372, elevation: 2558, type: "SNOW_FLAT" });
  });
  it("refuse ce qui n'est pas une liste, et saute une ligne sans coordonnées", () => {
    expect(parseSnowStations({})).toBeNull();
    expect(parseSnowStations([{ code: "X", label: "x", type: "SNOW_FLAT" }, { code: "Y", label: "y", lon: 9, lat: 46, elevation: 2000, type: "SNOW_FLAT" }])).toHaveLength(1);
  });
});

describe("parseSnowReading (mesures de DAV2 enregistrées le 21/12/2026)", () => {
  it("rend la dernière hauteur mesurée, en cm, avec son heure", () => {
    const reading = parseSnowReading(dav2Raw, "DAV2")!;
    expect(reading).toEqual({ code: "DAV2", measuredAt: Date.UTC(2026, 11, 21, 21, 0) / 1000, depth: 68.63 });
  });
  it("saute les lignes sans hauteur et date la dernière qui en a une", () => {
    const rows = [
      { station_code: "A", measure_date: "2026-12-21T10:00:00Z", HS: 50 },
      { station_code: "A", measure_date: "2026-12-21T11:00:00Z", HS: null },
    ];
    expect(parseSnowReading(rows, "A")).toEqual({ code: "A", measuredAt: Date.UTC(2026, 11, 21, 10) / 1000, depth: 50 });
  });
  it("écarte une hauteur négative, bruit du capteur, au lieu d'afficher « −0 cm »", () => {
    const rows = [
      { station_code: "A", measure_date: "2026-12-21T10:00:00Z", HS: 3 },
      { station_code: "A", measure_date: "2026-12-21T11:00:00Z", HS: -0.4 },
    ];
    expect(parseSnowReading(rows, "A")).toEqual({ code: "A", measuredAt: Date.UTC(2026, 11, 21, 10) / 1000, depth: 3 });
    expect(parseSnowReading([rows[1]], "A")).toEqual({ code: "A", measuredAt: null, depth: null });
  });
  it("ne devine rien quand aucune ligne n'a de hauteur ou que la réponse est illisible", () => {
    expect(parseSnowReading([{ station_code: "A", measure_date: "2026-12-21T10:00:00Z", HS: null }], "A")).toEqual({ code: "A", measuredAt: null, depth: null });
    expect(parseSnowReading([], "A")).toEqual({ code: "A", measuredAt: null, depth: null });
    expect(parseSnowReading({ detail: "Not Found" }, "A")).toBeNull();
  });
});

describe("nearestSnowStations", () => {
  const stations = parseSnowStations(stationsRaw)!;
  it("classe par distance, au plus trois, dans le rayon de 40 km", () => {
    const near = nearestSnowStations(stations, davos);
    expect(near[0].station.code).toBe("DAV2");
    expect(near[0].km).toBeLessThan(0.1);
    expect(near.length).toBeLessThanOrEqual(3);
    for (const entry of near) expect(entry.km).toBeLessThanOrEqual(SNOW_MAX_KM);
  });
  it("ne propose aucune station quand il n'y en a pas dans le rayon (France, par exemple)", () => {
    expect(nearestSnowStations(stations, { lat: 45.9237, lng: 6.8694 })).toEqual([]);
  });
});

describe("describeSnowStation", () => {
  const station = parseSnowStations(stationsRaw)!.find((s) => s.code === "DAV2")!;
  const at = Date.UTC(2026, 11, 21, 21, 0) / 1000;
  const near = (km: number) => ({ station, km });
  it("rend une mesure récente et proche sans réserve", () => {
    expect(describeSnowStation(near(3), { code: "DAV2", measuredAt: at, depth: 68.6 }, (at + 600) * 1000)).toMatchObject({ depth: 68.6, notes: [], ageSeconds: 600, km: 3, elevation: 2558 });
  });
  it("dit que la station est loin ou la mesure ancienne, sans cacher la valeur", () => {
    const far = describeSnowStation(near(SNOW_FAR_KM + 1), { code: "DAV2", measuredAt: at, depth: 70 }, (at + SNOW_OLD_SECONDS + 60) * 1000);
    expect(far).toMatchObject({ depth: 70, notes: ["far", "old"] });
  });
  it("ne montre plus la valeur d'une mesure trop vieille", () => {
    const expired = describeSnowStation(near(3), { code: "DAV2", measuredAt: at, depth: 70 }, (at + SNOW_EXPIRED_SECONDS + 1) * 1000);
    expect(expired).toMatchObject({ depth: null, notes: ["expired"] });
  });
  it("dit qu'il n'y a pas de valeur plutôt que d'en inventer une", () => {
    expect(describeSnowStation(near(3), { code: "DAV2", measuredAt: null, depth: null }, 0)).toMatchObject({ depth: null, measuredAt: null, notes: ["no-value"] });
    expect(describeSnowStation(near(3), null, 0)).toMatchObject({ depth: null, notes: ["no-value"] });
  });
});

describe("hauteur de neige du modèle, aux étages (réponse enregistrée le 21/12/2026, Davos)", () => {
  const levels: Level[] = [1800, 2558, 3200].map((elevation, i) => ({ role: i === 0 ? "ground" : "above", lat: 46.6989, lng: 9.8194, elevation }));
  it("demande snow_depth dans la même demande groupée, sous les dix variables", () => {
    const hourly = new URL(levelsUrl("https://api.open-meteo.com", levels)).searchParams.get("hourly")!.split(",");
    expect(hourly).toContain("snow_depth");
    expect(hourly.length).toBeLessThan(10);
  });
  it("lit les mètres du modèle en centimètres, par étage et par heure", () => {
    const read = parseLevels(modelRaw, levels)!;
    expect(read.levels.map((l) => l.hours[12].snowDepth)).toEqual([58, 70, 69]);
    const answer = modelSnowDepth(read, read.times[12]);
    expect(answer.map((a) => a.depth)).toEqual([58, 70, 69]);
    expect(answer[1].cell).toEqual({ lat: 46.692856, lng: 9.815574 });
    expect(modelSnowDepth(read, 1)).toEqual(answer.map((a) => ({ ...a, depth: null })));
  });
  it("laisse vide une colonne dans une autre unité", () => {
    const changed = structuredClone(modelRaw) as { hourly_units: Record<string, string> }[];
    changed[0].hourly_units.snow_depth = "cm";
    expect(parseLevels(changed, levels)!.levels[0].hours[12].snowDepth).toBeNull();
  });
});
