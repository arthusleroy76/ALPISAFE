import { describe, expect, it } from "vitest";
import { HOME_JOURNEY, journeyAt, stopAnchors, stopAt, type Stop } from "@/domain/home/journey";

const sections = [{ top: 56, height: 800 }, { top: 856, height: 900 }, { top: 1756, height: 900 }, { top: 2656, height: 500 }];

describe("stopAnchors : position de défilement de chaque étape", () => {
  it("part de 0, centre chaque étape et finit en bas de page", () => {
    expect(stopAnchors(sections, 800, 3400)).toEqual([0, 906, 1806, 2600]);
  });
  it("reste croissant sur une page courte", () => {
    expect(stopAnchors(sections, 800, 1000)).toEqual([0, 200, 200, 200]);
  });
});

describe("journeyAt", () => {
  it("situe la lecture entre deux étapes", () => {
    const anchors = [0, 100, 300];
    expect(journeyAt(-10, anchors)).toEqual({ index: 0, t: 0 });
    expect(journeyAt(50, anchors)).toEqual({ index: 0, t: 0.5 });
    expect(journeyAt(100, anchors)).toEqual({ index: 1, t: 0 });
    expect(journeyAt(200, anchors)).toEqual({ index: 1, t: 0.5 });
    expect(journeyAt(900, anchors)).toEqual({ index: 1, t: 1 });
    expect(journeyAt(200, [0, 200, 200, 200])).toEqual({ index: 2, t: 1 });
  });
});

describe("stopAt", () => {
  const a: Stop = { along: 0, follow: 0, azimuth: 0, elevation: 20, distance: 20, shift: 0.2 };
  const b: Stop = { along: 1, follow: 1, azimuth: 100, elevation: 40, distance: 10, shift: -0.2 };
  it("avance le point au rythme de la molette, et la caméra en douceur", () => {
    expect(stopAt([a, b], 0, 0)).toEqual(a);
    expect(stopAt([a, b], 0, 1)).toEqual(b);
    const quarter = stopAt([a, b], 0, 0.25);
    expect(quarter.along).toBe(0.25);
    expect(quarter.azimuth).toBeGreaterThan(0);
    expect(quarter.azimuth).toBeLessThan(25);
    expect(stopAt([a, b], 0, 0.5)).toMatchObject({ along: 0.5, azimuth: 50, distance: 15 });
  });
});

describe("parcours de l'accueil", () => {
  it("a six étapes, un point qui ne recule jamais, du sommet à la fin du fil", () => {
    expect(HOME_JOURNEY).toHaveLength(6);
    expect(HOME_JOURNEY[0].along).toBeLessThanOrEqual(0.05);
    expect(HOME_JOURNEY.at(-1)!.along).toBe(1);
    for (let i = 1; i < HOME_JOURNEY.length; i += 1) expect(HOME_JOURNEY[i].along).toBeGreaterThan(HOME_JOURNEY[i - 1].along);
  });
  it("laisse la place au texte : la scène alterne de côté d'une étape à l'autre", () => {
    const sides = HOME_JOURNEY.slice(1, 5).map((stop) => Math.sign(stop.shift));
    expect(sides).toEqual([1, -1, 1, -1]);
  });
});
