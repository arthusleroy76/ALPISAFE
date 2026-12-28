import { describe, expect, it } from "vitest";
import { buildGpx } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { parseGpx } from "@/shared/gpx/parse";
import type { TrackSegment } from "@/shared/gpx/types";
import { dropReliefBlock, withReliefBlock } from "@/shared/gpx/relief-block";
import { compareAltitudes } from "@/shared/trace/compare-relief";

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

  it("retire des deux côtés les points sans altitude, sans couper le calcul", () => {
    const result = compareAltitudes([segment([1000, null, 1100, null, 1200, null, 1300])], [[1000, 1050, 1100, 1150, 1200, 1250, 1300]]);
    expect(result).toMatchObject({ file: "partial", missingFile: 3, points: 7 });
    expect(result.relief).toMatchObject({ climb: { file: { ascentM: 300 }, relief: { ascentM: 300 } } });
  });

  it("ne donne aucun chiffre de relief quand un seul point n'a pas été lu", () => {
    const result = compareAltitudes([segment([1000, 1100])], [[1000, null]]);
    expect(result.relief).toEqual({ status: "unread", missing: 1 });
    expect(result.interval).not.toBeNull();
  });
});

/** Un fichier avec tout ce qu'AlpiSafe ne lit pas : rien de cela ne doit disparaître. */
const ORIGINAL = `<?xml version="1.0"?><gpx version="1.1" creator="Montre fictive" xmlns="http://www.topografix.com/GPX/1/1" xmlns:x="x">
<metadata><name>Col fictif</name><desc>Attention au pont</desc><author><name>Auteur fictif</name></author><copyright author="Auteur fictif"><license>https://creativecommons.org/licenses/by-sa/4.0/</license></copyright></metadata>
<wpt lat="45.0" lon="6.0"><ele>1234.56</ele><name>Refuge fictif</name><desc>Note</desc><sym>Lodge</sym></wpt>
<trk><trkseg>
<trkpt lat="45.000" lon="6.0"><ele>1000.4</ele><extensions><x:hr>150</x:hr></extensions></trkpt>
<trkpt lat="999" lon="6.0"><ele>5</ele></trkpt>
<trkpt lat="45.001" lon="6.0"/>
<trkpt lat="45.002" lon="6.0"><ele>1050</ele></trkpt>
</trkseg></trk>
</gpx>
`;

describe("altitudes du relief ajoutées au GPX de la sortie", () => {
  const original = parseGpx(ORIGINAL);
  const relief = [[990, 1010, 1060]];
  const text = withReliefBlock(ORIGINAL, original.segments, relief);
  const read = parseGpx(text);

  it("garde le texte d'origine et lit les altitudes du relief", () => {
    expect(text.startsWith(ORIGINAL)).toBe(true);
    expect(read.altitudes).toBe("relief");
    expect(read.segments[0].points.map((p) => p.ele)).toEqual([990, 1010, 1060]);
    expect(read.segments[0].points.map((p) => p.fileEle)).toEqual([1000.4, null, 1050]);
    expect(read.warnings.map((w) => w.code)).toEqual(["invalid-points-skipped", ...original.warnings.map((w) => w.code).filter((code) => code === "sparse-points")]);
  });

  it("revient au texte d'origine à l'octet près, même après plusieurs choix", () => {
    expect(dropReliefBlock(text)).toBe(ORIGINAL);
    expect(dropReliefBlock(withReliefBlock(text, read.segments, [[1, 2, 3]]))).toBe(ORIGINAL);
    expect(dropReliefBlock(ORIGINAL)).toBe(ORIGINAL);
  });

  it("pèse quelques octets par point", () => {
    const points = Array.from({ length: 19_000 }, (_, i) => `<trkpt lat="${45 + i / 1e5}" lon="6"><ele>${1000 + (i % 100)}.4</ele></trkpt>`).join("");
    const big = `<gpx><trk><trkseg>${points}</trkseg></trk></gpx>`;
    const gpx = parseGpx(big);
    const added = withReliefBlock(big, gpx.segments, [gpx.segments[0].points.map((p) => Math.round(p.ele!) + 3)]).length - big.length;
    expect(added).toBeLessThan(19_000 * 3);
  });

  it.each([
    ["trop court", text.replace(/,[-0-9]+-->$/, "-->")],
    ["illisible", text.replace(/,[-0-9]+-->$/, ",abc-->")],
    ["absurde", text.replace(/,[-0-9]+-->$/, ",999999-->")],
    ["venu d'un autre tracé", text.replace('lat="45.002"', 'lat="45.003"')],
  ])("ignore un bloc %s : les altitudes du fichier servent", (_, broken) => {
    expect(broken).not.toBe(text);
    const gpx = parseGpx(broken);
    expect(gpx.altitudes).toBeUndefined();
    expect(gpx.segments[0].points.map((p) => p.ele)).toEqual([1000.4, null, 1050]);
  });

  it("compare toujours les altitudes du fichier après le choix du relief", () => {
    expect(compareAltitudes(read.segments, relief)).toMatchObject({ file: "partial", missingFile: 1 });
  });

  it("l'export écrit les altitudes choisies, sans le bloc", () => {
    const exported = buildGpx({ name: read.name, gpx: read, checkpoints: [] });
    expect(exported).toContain("<ele>1010</ele>");
    expect(exported).toContain("modèle de relief");
    expect(exported).not.toContain("alpisafe-relief");
    expect(parseGpx(exported).segments[0].points.map((p) => p.ele)).toEqual([990, 1010, 1060]);
  });
});
