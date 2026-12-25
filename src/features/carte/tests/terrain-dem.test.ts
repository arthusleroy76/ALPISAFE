import { describe, expect, it } from "vitest";
import { densify, sampleTile, stepFor, terrariumMeters, tileKeys, tilePosition } from "@/features/carte/relief/dem";

describe("tuiles de relief", () => {
  it("place un point dans sa tuile, au pixel près", () => {
    expect(tilePosition(0, 0, 1)).toEqual({ x: 1, y: 1, px: 0, py: 0 });
    const t = tilePosition(45, 6, 12);
    expect(t.x).toBe(2116);
    expect(t.y).toBe(1473);
    expect(t.px).toBeGreaterThanOrEqual(0);
    expect(t.px).toBeLessThan(512);
    expect(t.py).toBeGreaterThanOrEqual(0);
    expect(t.py).toBeLessThan(512);
  });
  it("lit l'altitude d'un pixel Terrarium", () => {
    expect(terrariumMeters(133, 220, 0)).toBe(1500);
    expect(terrariumMeters(128, 0, 0)).toBe(0);
    expect(terrariumMeters(128, 0, 128)).toBe(0.5);
    expect(terrariumMeters(0, 0, 0)).toBe(-32768);
  });
  it("interpole entre les pixels, bords compris", () => {
    // Quatre pixels RGBA : 0, 100, 200, 300 m (R = 128 + m/256 n'est pas exact : on passe par G).
    const px = (m: number) => [128, m, 0, 255];
    const data = [...px(0), ...px(100), ...px(200), ...px(300)];
    expect(sampleTile(data, 0.5, 0.5, 2)).toBe(0);
    expect(sampleTile(data, 1.5, 0.5, 2)).toBe(100);
    expect(sampleTile(data, 1, 1, 2)).toBe(150);
    expect(sampleTile(data, 0, 0, 2)).toBe(0);
    expect(sampleTile(data, 2, 2, 2)).toBe(300);
  });
});

describe("points intermédiaires", () => {
  const a = { lat: 45, lon: 6 };
  const b = { lat: 45.009, lon: 6 };
  it("garde les points posés et n'écarte jamais deux points de plus du pas", () => {
    const points = densify([a, b], 100);
    expect(points[0]).toEqual(a);
    expect(points.at(-1)).toEqual(b);
    expect(points.length).toBe(12);
    for (let i = 1; i < points.length; i += 1) expect(Math.abs(points[i].lat - points[i - 1].lat) * 111_195).toBeLessThanOrEqual(100);
  });
  it("ne touche pas à deux points déjà plus proches que le pas", () => {
    expect(densify([a, { lat: 45.0004, lon: 6 }], 100)).toEqual([a, { lat: 45.0004, lon: 6 }]);
    expect(densify([a], 100)).toEqual([a]);
    expect(densify([], 100)).toEqual([]);
  });
  it("élargit le pas sur un très long tracé pour garder un nombre de points raisonnable", () => {
    expect(stepFor(50_000)).toBe(100);
    expect(stepFor(600_000)).toBe(200);
  });
  it("compte les tuiles nécessaires, sans doublon", () => {
    expect(tileKeys([a, { lat: 45.0001, lon: 6.0001 }], 12).size).toBe(1);
    expect(tileKeys([a, { lat: 45, lon: 7 }], 12).size).toBeGreaterThan(1);
  });
});
