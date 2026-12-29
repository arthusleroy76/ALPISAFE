import { describe, expect, it } from "vitest";
import { slopesLayer, slopesShown } from "@/features/carte/logique/slopes-choice";

const ECRINS = { lng: 6.33, lat: 44.92 };
const VALAIS = { lng: 7.72, lat: 45.99 };
const BOTH = { ign: true, relief: true };

describe("la couche des pentes de la préparation", () => {
  it("prend la carte de l'IGN en France, le calcul sur le relief ailleurs", () => {
    expect(slopesLayer(ECRINS, BOTH)).toBe("slopes");
    expect(slopesLayer(VALAIS, BOTH)).toBe("computedSlopes");
  });

  it("se contente de la couche branchée, et n'en invente aucune", () => {
    expect(slopesLayer(ECRINS, { ign: false, relief: true })).toBe("computedSlopes");
    expect(slopesLayer(VALAIS, { ign: true, relief: false })).toBe("slopes");
    expect(slopesLayer(ECRINS, { ign: false, relief: false })).toBeNull();
  });

  it.each([
    ["slopes", ECRINS, 10.4, false, "zoom"],
    ["slopes", ECRINS, 10.5, false, null],
    ["slopes", ECRINS, 11, true, "incomplete"],
    ["slopes", VALAIS, 13, false, "outside-coverage"],
    ["computedSlopes", VALAIS, 11.9, false, "zoom"],
    ["computedSlopes", VALAIS, 12, false, null],
    ["computedSlopes", VALAIS, 13, true, "incomplete"],
  ] as const)("%s en %o au zoom %s (échec %s) : %s", (layer, center, zoom, failed, notice) => {
    expect(slopesShown({ layer, center, zoom, failed })).toBe(notice);
  });
});
