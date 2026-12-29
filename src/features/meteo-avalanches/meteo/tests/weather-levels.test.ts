import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compareUrl, type Comparison } from "@/features/meteo-avalanches/meteo/logique/compare";
import { groundLevels, levelsUrl, modelSpread, parseLevels, planLevels, SPREAD_THRESHOLDS, traceLevels } from "@/features/meteo-avalanches/meteo/logique/levels";
import type { TrackSegment } from "@/shared/gpx/types";

const recorded = JSON.parse(readFileSync("tests/fixtures/network/open-meteo-etages-enregistre-2026-12-21.json", "utf8")) as unknown;
const BASE = "https://api.open-meteo.com";
const pt = (lat: number, lon: number, ele: number | null) => ({ lat, lon, ele, time: null });
const segment = (...points: ReturnType<typeof pt>[]): TrackSegment => ({ source: "track", name: null, points });

describe("traceLevels", () => {
  it("prend le point bas, le point haut et le point le plus proche du milieu", () => {
    const answer = traceLevels([segment(pt(45, 6, 1000), pt(45.01, 6, 1300), pt(45.02, 6, 1600), pt(45.03, 6, 1350))]);
    expect(answer).toEqual({
      status: "ok",
      levels: [
        { role: "low", lat: 45, lng: 6, elevation: 1000 },
        { role: "mid", lat: 45.01, lng: 6, elevation: 1300 },
        { role: "high", lat: 45.02, lng: 6, elevation: 1600 },
      ],
    });
  });
  it("garde deux étages quand aucun point n'est à 50 m d'écart des extrêmes", () => {
    const answer = traceLevels([segment(pt(45, 6, 1000), pt(45.02, 6, 1600))]);
    expect(answer.status === "ok" && answer.levels.map((l) => l.role)).toEqual(["low", "high"]);
  });
  it("ignore les points sans altitude et les relie d'un segment à l'autre", () => {
    const answer = traceLevels([segment(pt(45, 6, null), pt(45, 6.1, 1000)), segment(pt(45, 6.2, 2000), pt(45, 6.3, 1500))]);
    expect(answer.status === "ok" && answer.levels.map((l) => l.elevation)).toEqual([1000, 1500, 2000]);
  });
  it("dit qu'il n'y a aucune altitude ou que la trace est presque plate", () => {
    expect(traceLevels([segment(pt(45, 6, null), pt(45.1, 6, null))])).toEqual({ status: "no-elevation" });
    expect(traceLevels([segment(pt(45, 6, 1000), pt(45.1, 6, 1150))])).toEqual({ status: "flat" });
    expect(traceLevels([])).toEqual({ status: "no-elevation" });
  });
});

describe("groundLevels", () => {
  it("pose le point choisi puis deux étages à +500 m et +1 000 m, mêmes coordonnées", () => {
    expect(groundLevels({ lat: 45.9237, lng: 6.8694 }, 1035)).toEqual([
      { role: "ground", lat: 45.9237, lng: 6.8694, elevation: 1035 },
      { role: "above", lat: 45.9237, lng: 6.8694, elevation: 1535 },
      { role: "above", lat: 45.9237, lng: 6.8694, elevation: 2035 },
    ]);
  });
  it("ne devine pas l'altitude quand le service n'en donne pas", () => {
    expect(groundLevels({ lat: 45, lng: 6 }, null)).toBeNull();
  });
});

describe("planLevels", () => {
  const point = { lat: 45, lng: 6 };
  const climb = [segment(pt(45.1, 6.1, 1000), pt(45.2, 6.1, 2000))];
  it("préfère la trace chargée au point choisi", () => {
    expect(planLevels(climb, point, 3000)).toMatchObject({ source: "trace", fallback: null });
  });
  it("retombe sur le point choisi quand la trace n'a pas d'altitude ou est plate, en le disant", () => {
    expect(planLevels([segment(pt(45, 6, null))], point, 3000)).toMatchObject({ source: "point", fallback: "no-elevation" });
    expect(planLevels([segment(pt(45, 6, 1000), pt(45, 6.1, 1100))], point, 3000)).toMatchObject({ source: "point", fallback: "flat" });
    expect(planLevels(null, point, 3000)).toMatchObject({ source: "point", fallback: null });
  });
  it("ne propose rien sans trace ni altitude du point", () => {
    expect(planLevels(null, point, null)).toEqual({ source: "none" });
  });
});

describe("levelsUrl", () => {
  it("groupe les trois étages dans une demande, avec l'altitude de chacun", () => {
    const levels = groundLevels({ lat: 45.923712, lng: 6.869412 }, 1035.4)!;
    const url = new URL(levelsUrl(BASE, levels));
    expect(url.pathname).toBe("/v1/forecast");
    expect(url.searchParams.get("latitude")).toBe("45.9237,45.9237,45.9237");
    expect(url.searchParams.get("longitude")).toBe("6.8694,6.8694,6.8694");
    expect(url.searchParams.get("elevation")).toBe("1035,1535,2035");
    expect(url.searchParams.get("models")).toBe("dwd_icon_seamless");
    expect(url.searchParams.get("hourly")!.split(",")).toHaveLength(10);
    expect(url.searchParams.get("forecast_days")).toBe("7");
  });
});

describe("parseLevels (réponse enregistrée le 21/12/2026, Chamonix)", () => {
  const levels = [
    { role: "low", lat: 45.9237, lng: 6.8694, elevation: 1035 },
    { role: "mid", lat: 45.9237, lng: 6.8694, elevation: 2500 },
    { role: "high", lat: 45.8326, lng: 6.8651, elevation: 4806 },
  ] as const;
  it("lit une liste de lieux dans l'ordre demandé, chacun avec sa maille et son isotherme", () => {
    const read = parseLevels(recorded, [...levels])!;
    expect(read.timezone).toBe("Europe/Paris");
    expect(read.times).toHaveLength(24);
    expect(read.levels.map((l) => l.hours[12].temperature)).toEqual([1.7, -7.6, -23.4]);
    expect(read.levels.map((l) => l.hours[12].freezing)).toEqual([1260, 1960, 2770]);
    expect(read.levels[2].hours[12].gusts).toBe(31.7);
    expect(read.levels[1].cell).toEqual({ lat: 45.90935, lng: 6.9148893 });
  });
  it("refuse une réponse qui ne compte pas autant de lieux que d'étages", () => {
    expect(parseLevels((recorded as unknown[]).slice(0, 2), [...levels])).toBeNull();
    expect(parseLevels({ nope: 1 }, [...levels])).toBeNull();
    expect(parseLevels(null, [...levels])).toBeNull();
  });
  it("laisse vide une colonne dans une autre unité, sans rien compléter", () => {
    const changed = structuredClone(recorded) as { hourly_units: Record<string, string> }[];
    changed[0].hourly_units.snowfall = "inch";
    const read = parseLevels(changed, [...levels])!;
    expect(read.levels[0].hours[12].snowfall).toBeNull();
    expect(read.levels[1].hours[12].snowfall).not.toBeNull();
  });
  it("lit aussi un seul lieu rendu comme un objet", () => {
    const read = parseLevels((recorded as unknown[])[0], [levels[0]])!;
    expect(read.levels).toHaveLength(1);
  });
});

describe("compareUrl à une altitude", () => {
  it("n'ajoute l'altitude que si elle est demandée", () => {
    expect(new URL(compareUrl(BASE, { lat: 45, lng: 6 })).searchParams.has("elevation")).toBe(false);
    expect(new URL(compareUrl(BASE, { lat: 45, lng: 6 }, 3135.6)).searchParams.get("elevation")).toBe("3136");
  });
});

describe("modelSpread", () => {
  const comparison = (temps: Record<string, (number | null)[]>): Comparison => ({
    timezone: "Europe/Paris",
    times: [100, 200, 300],
    series: {
      dwd_icon_seamless: { temperature_2m: temps.a, snowfall: [0, 0, 0] },
      meteofrance_seamless: { temperature_2m: temps.b, snowfall: [0, 0, 2] },
      meteoswiss_icon_seamless: { temperature_2m: temps.c },
      ecmwf_ifs: {},
    },
    lastTime: { dwd_icon_seamless: 300, meteofrance_seamless: 300, meteoswiss_icon_seamless: 300, ecmwf_ifs: null },
  });
  it("donne le plus grand écart et le nombre d'heures au-dessus du seuil, sans désigner un modèle", () => {
    const spreads = modelSpread(comparison({ a: [-5, -5, -5], b: [-5, -2, -9], c: [-4, -5, null] }), [100, 200, 300]);
    const temperature = spreads.find((s) => s.value === "temperature_2m")!;
    expect(temperature).toMatchObject({ threshold: SPREAD_THRESHOLDS.temperature_2m, maxSpread: 4, hoursOver: 1, hoursCompared: 3 });
    expect(Object.keys(temperature).sort()).toEqual(["hoursCompared", "hoursOver", "maxSpread", "threshold", "value"]);
    expect(spreads.find((s) => s.value === "snowfall")).toMatchObject({ maxSpread: 2, hoursOver: 1, hoursCompared: 3 });
  });
  it("ne compare pas une heure où un seul modèle a une valeur, ni une grandeur absente", () => {
    const spreads = modelSpread(comparison({ a: [1, 1, 1], b: [null, null, null], c: [null, null, null] }), [100, 200, 300]);
    expect(spreads.find((s) => s.value === "temperature_2m")).toMatchObject({ maxSpread: null, hoursOver: 0, hoursCompared: 0 });
    expect(spreads.find((s) => s.value === "wind_gusts_10m")).toMatchObject({ maxSpread: null, hoursCompared: 0 });
  });
  it("ne regarde que les heures demandées", () => {
    const spreads = modelSpread(comparison({ a: [0, 0, 0], b: [10, 0, 0], c: [0, 0, 0] }), [200, 300]);
    expect(spreads.find((s) => s.value === "temperature_2m")).toMatchObject({ maxSpread: 0, hoursOver: 0, hoursCompared: 2 });
  });
});
