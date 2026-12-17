import { describe, expect, it } from "vitest";
import { GRADIENT_CLASSES, gradientClassOf, trackGradient, trackSteepness } from "@/domain/track/gradient";
import type { ProfileSample } from "@/domain/track/profile";

const s = (d: number, ele: number | null, seg = 0): ProfileSample => ({ d, ele, seg, lat: 45, lon: 6 });

describe("gradientClassOf", () => {
  it("classe en valeur absolue, bornes incluses à partir du seuil", () => {
    expect([9.9, 10, 19.9, 20, 29.9, 30, 70].map((v) => gradientClassOf(v).label)).toEqual([
      "moins de 10 %", "10 à 20 %", "10 à 20 %", "20 à 30 %", "20 à 30 %", "30 % et plus", "30 % et plus",
    ]);
  });
  it("une descente se classe comme une montée de même ampleur", () => {
    expect(gradientClassOf(-18).label).toBe(gradientClassOf(18).label);
  });
  it("quatre classes, dans l'ordre croissant", () => {
    expect(GRADIENT_CLASSES.map((c) => c.min)).toEqual([0, 10, 20, 30]);
  });
});

describe("trackGradient", () => {
  it("garde le signe : positif en montée, négatif en descente", () => {
    const up = trackGradient([s(0, 1000), s(100, 1020)]);
    const down = trackGradient([s(0, 1020), s(100, 1000)]);
    expect(up[0]).toBeCloseTo(20, 5);
    expect(down[0]).toBeCloseTo(-20, 5);
  });
  it("n'a pas assez de recul à moins de la fenêtre (100 m par défaut)", () => {
    expect(trackGradient([s(0, 1000), s(50, 1050)])).toEqual([null, null]);
  });
  it("ne calcule jamais à travers une coupure de segment, même quand la distance cumulée suffirait", () => {
    // Chaque segment fait moins de 100 m à lui seul ; bout à bout, les deux premiers et derniers points en font 140.
    const samples = [s(0, 1000, 0), s(80, 1080, 0), s(80, 2000, 1), s(140, 2100, 1)];
    expect(trackGradient(samples)).toEqual([null, null, null, null]);
  });
  it("sans altitude, ou liste vide : rien à calculer", () => {
    expect(trackGradient([s(0, null), s(150, null)])).toEqual([null, null]);
    expect(trackGradient([])).toEqual([]);
  });
});

describe("trackSteepness", () => {
  it("comble les points en bout de segment (pas assez de recul pour la fenêtre) avec la valeur valide la plus proche", () => {
    // Pente constante de 100 % ; les deux derniers points n'ont pas 100 m devant eux, trackGradient leur donne null.
    const samples = [s(0, 1000), s(60, 1060), s(120, 1120), s(180, 1180)];
    expect(trackGradient(samples).slice(2)).toEqual([null, null]);
    const steep = trackSteepness(samples);
    expect(steep.map((p) => p?.percent)).toEqual([100, 100, 100, 100]);
  });
  it("rien sur un segment sans altitude", () => {
    expect(trackSteepness([s(0, null), s(150, null)])).toEqual([null, null]);
  });
});
