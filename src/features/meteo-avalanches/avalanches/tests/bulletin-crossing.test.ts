import { describe, expect, it } from "vitest";
import { parseCaaml, type Contours } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import { elevationRange, inElevationRange, type Bulletin, type Problem } from "@/features/meteo-avalanches/avalanches/logique/common";
import { aspectCited, crossTrack, terrainAt } from "@/features/meteo-avalanches/avalanches/logique/crossing";

const NOW = Date.parse("2030-01-10T20:00:00Z");
const problem = (extra: Partial<Problem> = {}): Problem => ({ label: "Neige soufflée", period: "all_day", elevation: null, aspects: [], text: "", ...extra });
const bulletin = (problems: Problem[], extra: Partial<Bulletin> = {}): Bulletin => ({
  id: "b1", publishedAt: Date.parse("2030-01-10T16:00:00Z"), validFrom: Date.parse("2030-01-10T16:00:00Z"), validTo: Date.parse("2030-01-11T16:00:00Z"),
  nextUpdate: null, regions: ["Région fictive"], ratings: [], problems, rings: [[[[0, 0], [20, 0], [20, 60], [0, 60], [0, 0]]]],
  ...extra,
});

describe("altitudes citées par le bulletin", () => {
  it("lit « au-dessus de », « en dessous de » et « entre »", () => {
    expect(elevationRange({ lowerBound: "2000" })).toEqual({ lower: 2000, upper: null, treeline: false });
    expect(elevationRange({ upperBound: "2400" })).toEqual({ lower: null, upper: 2400, treeline: false });
    expect(elevationRange({ lowerBound: "2000", upperBound: "2400" })).toEqual({ lower: 2000, upper: 2400, treeline: false });
    expect(elevationRange({ lowerBound: "treeline" })).toEqual({ lower: null, upper: null, treeline: true });
    expect(elevationRange(undefined)).toBeNull();
  });
  it("teste une altitude contre les bornes, et dit quand la limite de la forêt ne se mesure pas", () => {
    const above = elevationRange({ lowerBound: "2000" })!;
    expect(inElevationRange(2000, above)).toBe(true);
    expect(inElevationRange(1999, above)).toBe(false);
    const below = elevationRange({ upperBound: "2400" })!;
    expect(inElevationRange(2400, below)).toBe(true);
    expect(inElevationRange(2401, below)).toBe(false);
    const forest = elevationRange({ lowerBound: "treeline" })!;
    expect(inElevationRange(2500, forest)).toBeNull();
    expect(inElevationRange(1500, elevationRange({ lowerBound: "2000", upperBound: "treeline" })!)).toBe(false);
  });
  it("les parseurs gardent les bornes numériques", () => {
    const contours: Contours = { "AT-07-01": [[[[11, 47], [12, 47], [12, 48], [11, 48], [11, 47]]]] };
    const [b] = parseCaaml({ bulletins: [{
      bulletinID: "x", validTime: { startTime: "2030-01-10T16:00:00Z", endTime: "2030-01-11T16:00:00Z" },
      regions: [{ regionID: "AT-07-01", name: "T" }],
      avalancheProblems: [{ problemType: "wind_slab", elevation: { lowerBound: "2000" }, aspects: ["N"] }],
    }] }, contours)!;
    expect(b.problems[0].elevationRange).toEqual({ lower: 2000, upper: null, treeline: false });
  });
});

describe("orientation citée", () => {
  it("accepte une orientation citée, y compris autour du nord (NO, N, NE)", () => {
    expect(aspectCited("N", ["NO"])).toBe(false);
    expect(aspectCited("NW", ["NO"])).toBe(true);
    expect(aspectCited("N", ["N"])).toBe(true);
    expect(aspectCited("SW", ["SO", "S"])).toBe(true);
    expect(aspectCited("E", [])).toBe(false);
  });
});

/** Un versant plan incliné : l'altitude monte vers l'est (la pente regarde l'ouest) ou vers le sud. */
const slopeToward = (kind: "west" | "north" | "flat", base = 2200, grade = 0.7) => ({ lat, lon }: { lat: number; lon: number }) => {
  if (kind === "flat") return base;
  const metersEast = (lon - 6) * 111_320 * Math.cos((45 * Math.PI) / 180);
  const metersNorth = (lat - 45) * 111_320;
  // Altitude croissante vers l'est : la descente regarde l'ouest. Croissante vers le sud : la descente regarde le nord.
  return kind === "west" ? base + grade * metersEast : base - grade * metersNorth;
};

describe("terrain sous un point", () => {
  it("donne l'orientation du versant, ou aucune sous 25° de pente", () => {
    expect(terrainAt(slopeToward("west", 2200, 0.7), { lat: 45, lon: 6 })).toMatchObject({ aspect: "W" });
    expect(terrainAt(slopeToward("north"), { lat: 45, lon: 6 })).toMatchObject({ aspect: "N" });
    expect(terrainAt(slopeToward("west", 2200, 0.2), { lat: 45, lon: 6 })?.aspect).toBeNull();
    expect(terrainAt(() => null, { lat: 45, lon: 6 })).toBeNull();
  });
});

const line = [{ lat: 45, lon: 6 }, { lat: 45, lon: 6.003 }, { lat: 45, lon: 6.006 }];
const sources = (b: Bulletin) => [{ name: "Source fictive", bulletins: [b] }];

describe("croisement trace et bulletin", () => {
  it("met en évidence les points dont l'orientation ET l'altitude sont citées", () => {
    const b = bulletin([problem({ aspects: ["O"], elevationRange: { lower: 2000, upper: null, treeline: false } })]);
    const result = crossTrack([line], slopeToward("west"), sources(b), NOW);
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.portions).toHaveLength(1);
    expect(result.portions[0].problems).toEqual(["Neige soufflée"]);
    expect(result.portions[0].points).toHaveLength(3);
    expect(result.used[0]).toMatchObject({ source: "Source fictive", publishedAt: b.publishedAt });
  });
  it("ne retient rien quand l'altitude est hors des bornes (« au-dessus de »)", () => {
    const b = bulletin([problem({ aspects: ["O"], elevationRange: { lower: 2800, upper: null, treeline: false } })]);
    const result = crossTrack([line], slopeToward("west"), sources(b), NOW);
    expect(result).toMatchObject({ status: "ok", portions: [] });
  });
  it("respecte « en dessous de »", () => {
    const b = bulletin([problem({ aspects: ["O"], elevationRange: { lower: null, upper: 2000, treeline: false } })]);
    expect(crossTrack([line], slopeToward("west", 2200), sources(b), NOW)).toMatchObject({ portions: [] });
    expect(crossTrack([line], slopeToward("west", 1500), sources(b), NOW)).toMatchObject({ portions: [{ points: expect.any(Array) }] });
  });
  it("ne retient rien quand l'orientation n'est pas citée", () => {
    const b = bulletin([problem({ aspects: ["NE", "N"], elevationRange: { lower: 2000, upper: null, treeline: false } })]);
    expect(crossTrack([line], slopeToward("west"), sources(b), NOW)).toMatchObject({ status: "ok", portions: [] });
  });
  it("ne retient rien sur une pente douce", () => {
    const b = bulletin([problem({ aspects: ["O"] })]);
    expect(crossTrack([line], slopeToward("west", 2200, 0.2), sources(b), NOW)).toMatchObject({ portions: [] });
  });
  it("sans altitude publiée, croise sur l'orientation seule et le dit", () => {
    const b = bulletin([problem({ aspects: ["O"] })]);
    const result = crossTrack([line], slopeToward("west"), sources(b), NOW);
    expect(result).toMatchObject({ status: "ok", altitudeMissing: true });
    if (result.status === "ok") expect(result.portions).toHaveLength(1);
  });
  it("limite de la forêt : rien n'est mis en évidence et c'est dit", () => {
    const b = bulletin([problem({ aspects: ["O"], elevationRange: { lower: null, upper: null, treeline: true } })]);
    expect(crossTrack([line], slopeToward("west"), sources(b), NOW)).toMatchObject({ status: "ok", portions: [], treelineOnly: true });
  });
  it("bulletin sans orientation : le dit", () => {
    const b = bulletin([problem({ aspects: [] })]);
    expect(crossTrack([line], slopeToward("west"), sources(b), NOW)).toMatchObject({ status: "no-aspect" });
  });
  it("bulletin absent, hors zone ou expiré : rien", () => {
    expect(crossTrack([line], slopeToward("west"), [{ name: "S", bulletins: [] }], NOW)).toMatchObject({ status: "no-bulletin" });
    const far = bulletin([problem({ aspects: ["O"] })], { rings: [[[[50, 50], [51, 50], [51, 51], [50, 51], [50, 50]]]] });
    expect(crossTrack([line], slopeToward("west"), sources(far), NOW)).toMatchObject({ status: "no-bulletin" });
    const old = bulletin([problem({ aspects: ["O"] })], { validTo: NOW - 1 });
    expect(crossTrack([line], slopeToward("west"), sources(old), NOW)).toMatchObject({ status: "no-bulletin" });
  });
  it("relief illisible : le dit", () => {
    const b = bulletin([problem({ aspects: ["O"] })]);
    expect(crossTrack([line], () => null, sources(b), NOW)).toMatchObject({ status: "unreadable" });
  });
});
