import { describe, expect, it } from "vitest";
import { MASSIFS as VIEWS } from "@/features/massifs/massifs";
import { BRA_PLACES } from "@/features/meteo-avalanches/avalanches/donnees/bra-centres";
import contours from "@/features/meteo-avalanches/avalanches/donnees/bra-massifs.json";
import { MASSIFS, massifById } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { coverageOf } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import { massifAt, type MassifContour } from "@/features/meteo-avalanches/avalanches/logique/massif-at";

const all = contours.massifs as MassifContour[];
const at = (lat: number, lng: number) => massifAt(all, { lat, lng });

describe("contours des massifs du bulletin", () => {
  it("couvre les 35 massifs du bulletin, sans l'Andorre, avec source, date et licence", () => {
    expect(all.map((m) => m.id).sort((a, b) => a - b)).toEqual(MASSIFS.map((m) => m.id).sort((a, b) => a - b));
    expect(all).toHaveLength(35);
    expect(massifById(71)).toBeNull();
    expect(contours.source).toContain("Météo-France");
    expect(contours.licence).toBe("Licence Ouverte 2.0");
    expect(contours.publishedOn).toBe("2026-11-26");
  });

  it.each([
    ["Alpes du Nord, Belledonne", 45.2, 5.99, 8],
    ["Alpes du Nord, Pralognan", 45.38, 6.72, 10],
    ["Alpes du Sud, Saint-Véran", 44.7, 6.87, 17],
    ["Pyrénées, Barèges", 42.897, 0.065, 66],
    ["Pyrénées, Saint-Lary", 42.82, 0.32, 67],
    ["Corse, Asco", 42.4, 8.95, 40],
    ["Corse, Vizzavona", 42.11, 9.13, 41],
  ])("trouve le massif d'un lieu : %s", (_, lat, lng, id) => {
    expect(at(lat as number, lng as number)).toBe(id);
  });

  it.each([["Paris", 48.85, 2.35], ["Zermatt", 46.02, 7.75], ["Corte", 42.3, 9.15], ["Andorre-la-Vieille", 42.507, 1.522]])(
    "ne propose rien hors contour : %s", (_, lat, lng) => {
      expect(at(lat as number, lng as number)).toBeNull();
    },
  );

  it("chaque centre proposé dans la liste tombe dans son propre massif, et sa source est la France", () => {
    expect(BRA_PLACES.map((p) => p.id).sort((a, b) => a - b)).toEqual(MASSIFS.map((m) => m.id).sort((a, b) => a - b));
    for (const { id, center: [lng, lat] } of BRA_PLACES) {
      expect(at(lat, lng), `massif ${id}`).toBe(id);
      expect(coverageOf({ lat, lng }).source, `massif ${id}`).toBe("france");
    }
  });

  it("où que soit le point d'un massif, jusqu'à sa limite, la source proposée est la France", () => {
    const missed = all.flatMap(({ id, polygons }) => polygons.flatMap(([outline]) => outline)
      .filter(([lng, lat]) => coverageOf({ lat, lng }).source !== "france").map(([lng, lat]) => ({ id, lng, lat })));
    expect(missed).toEqual([]);
  });

  it("les valeurs de la liste ne se doublent pas et gardent celles qui existaient", () => {
    const values = [...BRA_PLACES.map((p) => p.value), ...VIEWS.map((m) => m.slug).filter((slug) => !BRA_PLACES.some((p) => p.value === slug))];
    expect(new Set(values).size).toBe(values.length);
    for (const [value, id] of [["mont-blanc", 3], ["vanoise", 10], ["mercantour", 23]] as const) expect(BRA_PLACES.find((p) => p.value === value)?.id).toBe(id);
  });

  it("entre deux voisins, ni trou ni recouvrement : de chaque côté d'une limite partagée, un seul massif, différent", () => {
    const edges = new Map<string, { a: number[]; b: number[]; ids: number[] }>();
    for (const { id, polygons } of all) {
      for (const [outline] of polygons) {
        for (let i = 1; i < outline.length; i++) {
          const [a, b] = [outline[i - 1], outline[i]];
          const key = [a.join(), b.join()].sort().join("|");
          const edge = edges.get(key) ?? { a, b, ids: [] };
          edge.ids.push(id);
          edges.set(key, edge);
        }
      }
    }
    const shared = [...edges.values()].filter((edge) => edge.ids.length > 1);
    expect(shared.length).toBeGreaterThan(2500);
    const wrong = shared.filter(({ a, b, ids }) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [dx, dy] = [(-(b[1] - a[1]) / length) * 2e-6, ((b[0] - a[0]) / length) * 2e-6];
      const sides = [1, -1].map((side) => at((a[1] + b[1]) / 2 + side * dy, (a[0] + b[0]) / 2 + side * dx));
      return sides.join() !== ids.join() && sides.reverse().join() !== ids.join();
    });
    expect(wrong).toEqual([]);
  }, 30_000);
});

describe("massifAt", () => {
  const square = (id: number, west: number, east: number, hole?: boolean): MassifContour => ({
    id,
    polygons: [[
      [[west, 0], [east, 0], [east, 10], [west, 10], [west, 0]],
      ...(hole ? [[[1, 4], [2, 4], [2, 6], [1, 6], [1, 4]] as Array<[number, number]>] : []),
    ]],
  });

  it("rend null pour un point commun à deux contours : limite, sommet ou recouvrement", () => {
    const shapes = [square(1, 0, 5), square(2, 5, 9)];
    expect(massifAt(shapes, { lng: 5, lat: 3 })).toBeNull();
    expect(massifAt(shapes, { lng: 5, lat: 10 })).toBeNull();
    expect(massifAt([square(1, 0, 6), square(2, 5, 9)], { lng: 5.5, lat: 3 })).toBeNull();
    expect(massifAt(shapes, { lng: 4.999, lat: 3 })).toBe(1);
    expect(massifAt(shapes, { lng: 0, lat: 3 })).toBe(1);
  });

  it("un trou n'est pas dans le massif", () => {
    expect(massifAt([square(1, 0, 5, true)], { lng: 1.5, lat: 5 })).toBeNull();
    expect(massifAt([square(1, 0, 5, true)], { lng: 3, lat: 5 })).toBe(1);
  });
});
