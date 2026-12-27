import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { describeTyrolStation, nearestTyrolStations, parseTyrolStations, type TyrolStation } from "@/features/meteo-avalanches/meteo/logique/tyrol";

const file = JSON.parse(readFileSync("tests/fixtures/network/tyrol-stations-enregistre-2026-12-27.json", "utf8")) as unknown;
const stations = parseTyrolStations(file)!;
const named = (name: string) => stations.find((station) => station.name === name)!;
const stubai = { lat: 47.0, lng: 11.1 };

const station = (over: Partial<TyrolStation>): TyrolStation => ({
  id: "a", name: "A", lat: 47, lng: 11.1, elevation: 2000, measuredAt: 1000, depth: null, depthChange24: null,
  air: null, windKmh: null, gustKmh: null, windFrom: null, ...over,
});

describe("lecture des stations du Tyrol", () => {
  it("ne garde que les stations exploitées par le seul LWD Tirol", () => {
    expect(stations.map((s) => s.name).sort()).toEqual(["Lämmerbichlalm", "Schaufeljoch", "Schwarze Schneid", "Speicherteich Axamer Lizum"]);
  });

  it("lit l'altitude, l'heure avec son fuseau et le vent déjà en km/h, arrondis au dixième", () => {
    expect(named("Schaufeljoch")).toMatchObject({
      lat: 46.9772, lng: 11.1109, elevation: 3160, measuredAt: Date.parse("2026-12-27T11:50:00+01:00") / 1000,
      air: -8, windKmh: 14.3, gustKmh: 59.5, windFrom: 87.8, depth: null, depthChange24: null,
    });
    expect(named("Lämmerbichlalm")).toMatchObject({ depth: 105.8, depthChange24: -9.1, windKmh: null });
    expect(named("Speicherteich Axamer Lizum")).not.toHaveProperty("fresh24");
    expect(named("Speicherteich Axamer Lizum")).not.toHaveProperty("fresh72");
  });

  it("écarte une entrée sans date, sans position ou sans nom, et rend absente une valeur nulle ou une neige négative", () => {
    const feature = (properties: object, coordinates: unknown = [11, 47, 2000]) => ({
      type: "Feature", id: "x", geometry: { type: "Point", coordinates },
      properties: { name: "X", operator: "LWD Tirol", date: "2026-12-27T11:00:00+01:00", ...properties },
    });
    const parsed = parseTyrolStations({ features: [
      feature({ date: "hier" }), feature({}, [11, 47]), feature({ name: undefined }), null,
      feature({ HS: -2, LT: null, WG: "12", HSD24: -4 }),
    ] })!;
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({ depth: null, air: null, windKmh: null, depthChange24: null, noDepth: true });
  });

  it("rend null quand la réponse n'est pas une collection", () => {
    expect(parseTyrolStations({})).toBeNull();
    expect(parseTyrolStations(null)).toBeNull();
  });
});

describe("choix des stations proches", () => {
  it("sépare les stations avec hauteur de neige des stations de vent sans neige, les plus proches d'abord, 40 km au plus", () => {
    const list = [
      station({ id: "n3", depth: 10, lat: 47.3 }), station({ id: "n1", depth: 10, lat: 47.01 }), station({ id: "n2", depth: 10, lat: 47.1 }),
      station({ id: "loin", depth: 10, lat: 48 }), station({ id: "v", windKmh: 0, lat: 47.02 }), station({ id: "air", air: -3 }),
    ];
    const found = nearestTyrolStations(list, stubai, 1_600_000);
    expect(found.snow.map((e) => e.station.id)).toEqual(["n1", "n2"]);
    expect(found.wind.map((e) => e.station.id)).toEqual(["v"]);
  });

  it("une hauteur négative ou absente retire la variation sur 24 h et sort la station du groupe neige", () => {
    const feature = (properties: object) => ({
      type: "Feature", id: "x", geometry: { type: "Point", coordinates: [11.1, 47, 2000] },
      properties: { name: "X", operator: "LWD Tirol", date: "2026-12-27T11:00:00+01:00", WG: 12, ...properties },
    });
    const parsed = parseTyrolStations({ features: [feature({ HS: -0.04, HSD24: 2 }), feature({ HSD24: -4 }), feature({})] })!;
    expect(parsed.map((s) => [s.depth, s.depthChange24, s.noDepth])).toEqual([[null, null, true], [null, null, true], [null, null, undefined]]);
    const found = nearestTyrolStations(parsed, stubai, parsed[0].measuredAt * 1000);
    expect(found.snow).toEqual([]);
    expect(describeTyrolStation(found.wind[0], parsed[0].measuredAt * 1000).values).toMatchObject({ depth: null, noDepth: true });
  });

  it("une station muette depuis plus de 48 h passe derrière une station à jour plus lointaine", () => {
    const now = 1_000_000;
    const list = [
      station({ id: "muette", depth: 10, lat: 47.001, measuredAt: now - 49 * 3600 }),
      station({ id: "a", depth: 10, lat: 47.05, measuredAt: now }), station({ id: "b", depth: 10, lat: 47.1, measuredAt: now }),
    ];
    expect(nearestTyrolStations(list, stubai, now * 1000).snow.map((e) => e.station.id)).toEqual(["a", "b"]);
    expect(nearestTyrolStations(list.slice(0, 2), stubai, now * 1000).snow.map((e) => e.station.id)).toEqual(["a", "muette"]);
  });

  it("signale une station loin ou une mesure ancienne, et retire les valeurs au-delà de 48 h", () => {
    const at = 1_000_000;
    const entry = { station: station({ measuredAt: at, depth: 50 }), km: 20 };
    expect(describeTyrolStation(entry, (at + 600) * 1000)).toMatchObject({ notes: ["far"], ageSeconds: 600, values: { depth: 50 } });
    expect(describeTyrolStation(entry, (at + 4 * 3600) * 1000).notes).toEqual(["far", "old"]);
    expect(describeTyrolStation(entry, (at + 49 * 3600) * 1000)).toMatchObject({ notes: ["far", "expired"], values: null, measuredAt: at });
  });
});
