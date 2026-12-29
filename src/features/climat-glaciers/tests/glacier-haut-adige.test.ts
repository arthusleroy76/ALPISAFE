import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ParsedGpx } from "@/shared/gpx/types";
import {
  describeGlacierChanges,
  inventoriesForTrack,
  parseGlacierData,
  parseSouthTyrolData,
  SOUTH_TYROL_INVENTORY,
} from "@/features/climat-glaciers/glacier-changes";
import { buildSheet } from "@/features/preparation-sorties/logique/sortie/sheet";
import { EMPTY_DETAILS } from "@/features/preparation-sorties/logique/sortie/details";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { EMPTY_PLAN_B } from "@/features/preparation-sorties/logique/sortie/turnaround";

// Toutes les géométries de ce fichier sont fictives.
const track = (points: Array<[number, number]>): ParsedGpx => ({
  name: "fictive",
  segments: [{ source: "track", name: null, points: points.map(([lat, lon]) => ({ lat, lon, ele: null, time: null })) }],
  waypoints: [],
  warnings: [],
});

const square = (lat: number, lon: number) => ({
  type: "Polygon" as const,
  coordinates: [[[lon, lat], [lon + 0.01, lat], [lon + 0.01, lat + 0.01], [lon, lat + 0.01], [lon, lat]]],
});

const feature = (id: string, nameDe: string, nameIt: string, area: number, geometry = square(46.8, 11.0)) => ({
  properties: { id, name_de: nameDe, name_it: nameIt, area_km2: area },
  geometry,
});

const collection = (...features: unknown[]) => ({ features });
const inZone = track([[46.805, 11.005]]);

describe("zones lues selon la trace", () => {
  it("Haut-Adige seul, Suisse seule, les deux à la frontière, aucune ailleurs", () => {
    const ids = (lat: number, lon: number) => inventoriesForTrack(track([[lat, lon]])).map((inventory) => inventory.id);
    expect(ids(46.8, 11.0)).toEqual(["haut-adige"]);
    expect(ids(46.0, 7.6)).toEqual(["suisse"]);
    expect(ids(46.55, 10.45)).toEqual(["suisse", "haut-adige"]);
    expect(ids(45.0, 6.0)).toEqual([]);
  });

  it("une trace hors des deux rectangles : outside, rien à lire", () => {
    expect(describeGlacierChanges(track([[45.0, 6.0]]), null)).toEqual({ kind: "outside" });
  });

  it("l'inventaire d'une zone touchée manque : non lu, jamais « aucun glacier »", () => {
    const swiss = parseGlacierData(collection(), collection(), {});
    expect(describeGlacierChanges(inZone, [swiss])).toEqual({ kind: "unread" });
  });

  it("le rectangle couvre les contours versionnés avec 0,03° de marge", () => {
    const points = ["1997", "2017"].flatMap((year) => {
      const file = JSON.parse(readFileSync(`public/data/climat/haut-adige-${year}.geojson`, "utf8"));
      return file.features.flatMap((f: { geometry: { type: string; coordinates: number[][][] & number[][][][] } }) =>
        f.geometry.type === "Polygon" ? f.geometry.coordinates.flat() : f.geometry.coordinates.flat(2),
      );
    }) as number[][];
    const { bbox } = SOUTH_TYROL_INVENTORY;
    expect(Math.min(...points.map(([lon]) => lon)) - 0.03).toBeGreaterThanOrEqual(bbox.minLon);
    expect(Math.max(...points.map(([lon]) => lon)) + 0.03).toBeLessThanOrEqual(bbox.maxLon);
    expect(Math.min(...points.map(([, lat]) => lat)) - 0.03).toBeGreaterThanOrEqual(bbox.minLat);
    expect(Math.max(...points.map(([, lat]) => lat)) + 0.03).toBeLessThanOrEqual(bbox.maxLat);
  });
});

describe("lignes du Haut-Adige", () => {
  const lines = (oldFeatures: unknown[], newFeatures: unknown[]) => {
    const result = describeGlacierChanges(inZone, [parseSouthTyrolData(collection(...oldFeatures), collection(...newFeatures))]);
    return result.kind === "comparisons" ? result.lines : [];
  };

  it("porte les années de l'inventaire, les surfaces publiées des morceaux additionnées et les deux noms", () => {
    const old = [feature("39", "Fiktivferner", "Vedretta Fittizia", 1.5), feature("39", "", "", 0.5)];
    const current = [feature("39", "", "", 0.2), feature("39", "Fiktivferner", "Vedretta Fittizia", 1.2)];
    expect(lines(old, current)).toEqual(["Fiktivferner / Vedretta Fittizia : 1997 2,0 km², 2017 1,4 km² (−30 %)"]);
  });

  it("sans équivalent en 2017 : garde le nom, ou le numéro d'inventaire quand il n'y en a pas", () => {
    expect(lines([feature("217", "", "", 0.04)], [])).toEqual([
      "Glacier sans nom (n° 217 de l’inventaire) : contour de 1997 sans équivalent en 2017 (disparu, fusionné ou renommé : à vérifier)",
    ]);
    expect(lines([feature("5", "", "Vedretta Fittizia", 0.04)], [])[0]).toMatch(/^Vedretta Fittizia : contour de 1997/);
  });

  it("sans contour de 1997 : le dit avec les années du Haut-Adige", () => {
    expect(lines([], [feature("7", "Neuferner", "", 0.3)])).toEqual([
      "Neuferner : pas de contour de 1997 avec cet identifiant (nouveau, séparé ou renommé : à vérifier)",
    ]);
  });
});

describe("source affichée", () => {
  const citation = "doi:10.5281/zenodo.7615565";
  const sheetText = (gpx: ParsedGpx, glaciers: ReturnType<typeof parseGlacierData>[]) =>
    buildSheet({
      title: "Sortie fictive",
      demo: false,
      madeOn: "2026-12-22",
      gpx,
      checkpoints: [],
      timing: DEFAULT_TIMING,
      planB: EMPTY_PLAN_B,
      rating: EMPTY_RATING,
      details: EMPTY_DETAILS,
      variant: null,
      includeNames: false,
      checklist: [],
      pack: [],
      huts: [],
      nights: [],
      dayStarts: [],
      glacierChanges: describeGlacierChanges(gpx, glaciers),
    });

  const southTyrol = parseSouthTyrolData(collection(feature("39", "Fiktivferner", "", 1)), collection(feature("39", "Fiktivferner", "", 0.5)));

  it("cite le jeu du Haut-Adige et CC BY 4.0 seulement quand une de ses lignes est présente, sans source suisse", () => {
    const html = sheetText(inZone, [southTyrol]);
    expect(html).toContain(citation);
    expect(html).toContain("CC BY 4.0");
    expect(html).not.toContain("GLAMOS, inventaires suisses");
    expect(html).not.toContain("Swiss Glacier Length Change");
  });

  it("ne cite pas le Haut-Adige pour une liste suisse", () => {
    const zinal = track([[46.005, 7.605]]);
    const swiss = parseGlacierData(
      collection({ properties: { SGI: "F1" }, geometry: square(46.0, 7.6) }),
      collection({ properties: { "sgi-id": "F1", name: "Glacier fictif", area_km2: 0.5 }, geometry: square(46.0, 7.6) }),
      {},
    );
    const html = sheetText(zinal, [swiss]);
    expect(html).toContain("GLAMOS, inventaires suisses");
    expect(html).not.toContain(citation);
  });
});
