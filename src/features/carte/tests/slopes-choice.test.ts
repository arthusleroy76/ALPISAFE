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

describe("le choix sur la partie visible", () => {
  // Fenêtre autour du centre : [ouest, sud, est, nord].
  const view = (lng: number, lat: number, zoom: number, half: number) => ({ lng, lat, zoom, bounds: [lng - half, lat - half, lng + half, lat + half] as [number, number, number, number] });

  it("garde l'IGN quand tout l'écran est en France", () => {
    expect(slopesLayer(view(6.33, 44.92, 13, 0.02), BOTH)).toBe("slopes");
  });

  it("passe au calcul dès que l'écran déborde, au zoom 12 ou plus, même centre en France", () => {
    expect(slopesLayer(view(6.95, 45.9, 12, 0.15), BOTH)).toBe("computedSlopes");
    expect(slopesLayer(view(7.02, 45.93, 13, 0.05), BOTH)).toBe("computedSlopes");
  });

  it("garde l'IGN entre 10,5 et 12 quand l'écran déborde", () => {
    expect(slopesLayer(view(6.95, 45.9, 11.9, 0.3), BOTH)).toBe("slopes");
    expect(slopesLayer(view(7.02, 45.93, 10.5, 0.3), BOTH)).toBe("slopes");
  });

  it("calcule quand rien de l'écran n'est en France, quel que soit le zoom", () => {
    expect(slopesLayer(view(7.72, 45.99, 10.8, 0.1), BOTH)).toBe("computedSlopes");
  });

  it("sans calcul disponible, l'IGN reste et ne se dit hors zone que si rien n'est en France", () => {
    const only = { ign: true, relief: false };
    const straddling = view(7.05, 45.93, 13, 0.1);
    expect(slopesLayer(straddling, only)).toBe("slopes");
    expect(slopesShown({ layer: "slopes", center: straddling, zoom: 13, failed: false })).toBeNull();
    expect(slopesShown({ layer: "slopes", center: view(7.72, 45.99, 13, 0.1), zoom: 13, failed: false })).toBe("outside-coverage");
  });
});
