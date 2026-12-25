import { describe, expect, it } from "vitest";
import contours from "@/features/meteo-avalanches/avalanches/donnees/bra-massifs.json";
import type { MassifContour } from "@/features/meteo-avalanches/avalanches/logique/massif-at";
import { massifName } from "@/features/refuges/logique/catalogue/geography";

const massifs = contours.massifs as MassifContour[];

describe("massif d'une structure", () => {
  it("nomme le massif français d'après les contours", () => {
    expect(massifName({ lat: 45.8517, lng: 6.8307 }, ["FR"], massifs)).toBe("Mont-Blanc");
  });

  it("reste inconnu hors de France et hors de tout contour", () => {
    expect(massifName({ lat: 45.8517, lng: 6.8307 }, ["IT"], massifs)).toBeNull();
    expect(massifName({ lat: 48.85, lng: 2.35 }, ["FR"], massifs)).toBeNull();
  });
});
