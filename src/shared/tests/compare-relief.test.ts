import { describe, expect, it } from "vitest";
import { buildGpx } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { parseGpx } from "@/shared/gpx/parse";
import type { TrackSegment } from "@/shared/gpx/types";
import { compareAltitudes, withFileAltitudes, withReliefAltitudes } from "@/shared/trace/compare-relief";

/** Points espacés d'environ 111 m vers le nord. */
const segment = (eles: Array<number | null>, from = 45): TrackSegment => ({
  source: "track", name: null, points: eles.map((ele, i) => ({ lat: from + i * 0.001, lon: 6, ele, time: null })),
});

describe("compareAltitudes", () => {
  it("relit le dénivelé aux mêmes points avec le lissage de 5 m", () => {
    const result = compareAltitudes([segment([1000, 1100, 1050])], [[1000, 1103, 1143]]);
    expect(result.file).toBe("complete");
    expect(result.relief).toMatchObject({ status: "read", climb: { file: { ascentM: 100, descentM: 50 }, relief: { ascentM: 143, descentM: 0 } } });
  });

  it("donne le plus grand écart d'altitude et son kilomètre", () => {
    const result = compareAltitudes([segment([1000, 1100, 1050])], [[1000, 1103, 1143]]);
    if (result.relief.status !== "read") throw new Error("relief non lu");
    expect(result.relief.maxGap?.meters).toBe(93);
    expect(result.relief.maxGap?.km).toBeCloseTo(0.222, 2);
  });

  it("donne le plus long intervalle sans point, coupures non comptées", () => {
    const far = segment([1000, 1000], 46);
    far.points[1].lat = 46.01;
    const result = compareAltitudes([segment([1000, 1000]), far], [[1000, 1000], [1000, 1000]]);
    expect(result.interval?.meters).toBeCloseTo(1112, 0);
    expect(result.interval?.km).toBeCloseTo(0.111, 2);
  });

  it("dit qu'un fichier est sans altitude, sans comparer", () => {
    const result = compareAltitudes([segment([null, null])], [[1000, 1040]]);
    expect(result.file).toBe("absent");
    expect(result.relief).toMatchObject({ status: "read", climb: null, maxGap: null, all: { ascentM: 40, descentM: 0 } });
  });

  it("ne compare pas des altitudes toutes à zéro", () => {
    const result = compareAltitudes([segment([0, 0])], [[1000, 1040]]);
    expect(result.file).toBe("zeros");
    expect(result.relief).toMatchObject({ climb: null, maxGap: null });
  });

  it("laisse de côté, des deux côtés, les points sans altitude dans le fichier", () => {
    const result = compareAltitudes([segment([1000, null, 1050, 1080])], [[1000, 1500, 1050, 1090]]);
    expect(result).toMatchObject({ file: "partial", missingFile: 1, points: 4 });
    expect(result.relief).toMatchObject({ climb: { file: { ascentM: 30 }, relief: { ascentM: 40 } } });
  });

  it("ne donne aucun chiffre de relief quand un seul point n'a pas été lu", () => {
    const result = compareAltitudes([segment([1000, 1100])], [[1000, null]]);
    expect(result.relief).toEqual({ status: "unread", missing: 1 });
    expect(result.interval).not.toBeNull();
  });
});

describe("altitudes du relief dans le fichier de la sortie", () => {
  const original = parseGpx(buildGpx({
    name: "Col fictif",
    gpx: { name: "Col fictif", segments: [segment([1000.4, null, 1050])], waypoints: [], warnings: [] },
    checkpoints: [],
  }));
  const relief = withReliefAltitudes(original, [[990, 1010, 1060]]);
  const text = buildGpx({ name: relief.name, gpx: relief, checkpoints: [] });
  const read = parseGpx(text);

  it("un fichier relu donne les altitudes du relief et garde celles du fichier", () => {
    expect(read.altitudes).toBe("relief");
    expect(read.segments[0].points.map((p) => p.ele)).toEqual([990, 1010, 1060]);
    expect(read.segments[0].points.map((p) => p.fileEle)).toEqual([1000.4, null, 1050]);
    expect(read.warnings.map((w) => w.code)).not.toContain("partial-elevation");
    expect(text).toContain("modèle de relief");
  });

  it("revient aux altitudes du fichier sans le réimporter", () => {
    const back = parseGpx(buildGpx({ name: read.name, gpx: withFileAltitudes(read), checkpoints: [] }));
    expect(back).toEqual(original);
  });

  it("compare toujours les altitudes du fichier après le choix du relief", () => {
    const result = compareAltitudes(read.segments, [[990, 1010, 1060]]);
    expect(result).toMatchObject({ file: "partial", missingFile: 1 });
  });

  it("un second choix du relief ne perd pas les altitudes du fichier", () => {
    const twice = withReliefAltitudes(read, [[991, 1011, 1061]]);
    expect(twice.segments[0].points.map((p) => p.fileEle)).toEqual([1000.4, null, 1050]);
  });

  it("ignore ce repère dans un fichier qu'AlpiSafe n'a pas écrit", () => {
    const other = parseGpx(text.replace('creator="AlpiSafe"', 'creator="autre"'));
    expect(other.altitudes).toBeUndefined();
    expect(other.segments[0].points[0]).not.toHaveProperty("fileEle");
  });
});
