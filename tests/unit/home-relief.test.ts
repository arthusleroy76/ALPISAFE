import { describe, expect, it } from "vitest";
import data from "@/design/relief-ecrins.json";
import { decodeRelief, encodeHeights, groundHit, heightAt, toWorld, type ReliefData } from "@/domain/home/relief";
import { drapedRoute, sampleSpline, THREAD_CONTROLS } from "@/domain/home/route";

const meta = { bounds: [6, 45, 6.1, 45.1] as ReliefData["bounds"], place: "essai", source: "essai", generated: "2026-11-29" };

describe("encodeHeights et decodeRelief", () => {
  it("restitue les altitudes au mètre près", () => {
    const heights = [1000, 1003, 990, 1200, 1250, 1100.4, 3999.6, 800, 801];
    const relief = decodeRelief({ ...meta, cols: 3, rows: 3, ...encodeHeights(heights, 3) });
    expect(Array.from(relief.heights)).toEqual([1000, 1003, 990, 1200, 1250, 1100, 4000, 800, 801]);
    expect(relief.min).toBe(800);
    expect(relief.max).toBe(4000);
  });
  it("mesure le terrain en kilomètres", () => {
    const relief = decodeRelief({ ...meta, cols: 2, rows: 2, ...encodeHeights([1, 2, 3, 4], 2) });
    expect(relief.depth).toBeCloseTo(11.12, 1);
    expect(relief.width).toBeCloseTo(7.86, 1);
  });
  it("refuse une grille incomplète", () => {
    expect(() => decodeRelief({ ...meta, cols: 3, rows: 3, base: 0, deltas: [1, 2] })).toThrow(/grille/);
  });
});

describe("heightAt et toWorld", () => {
  const relief = decodeRelief({ ...meta, cols: 2, rows: 2, ...encodeHeights([1000, 2000, 3000, 4000], 2) });
  it("interpole entre les points et reste dans la grille", () => {
    expect(heightAt(relief, 0, 0)).toBe(1000);
    expect(heightAt(relief, 1, 1)).toBe(4000);
    expect(heightAt(relief, 0.5, 0.5)).toBe(2500);
    expect(heightAt(relief, -3, 7)).toBe(3000);
  });
  it("place l'est vers x, le sud vers z et l'altitude vers le haut", () => {
    const [x, y, z] = toWorld(relief, 1, 1, 1);
    expect(x).toBeCloseTo(relief.width / 2, 5);
    expect(z).toBeCloseTo(relief.depth / 2, 5);
    expect(y).toBeCloseTo((4000 - relief.min) / 1000, 5);
    expect(toWorld(relief, 1, 1, 2)[1]).toBeCloseTo(2 * y, 5);
  });
});

describe("groundHit : le sol visé par la souris", () => {
  const relief = decodeRelief({ ...meta, cols: 3, rows: 3, ...encodeHeights([1000, 1000, 1000, 1000, 3000, 1000, 1000, 1000, 1000], 3) });
  it("trouve le premier point du terrain sur le rayon", () => {
    const top = groundHit(relief, [0, 10, 0], [0, -1, 0], 1)!;
    expect(top[0]).toBeCloseTo(0, 1);
    expect(top[1]).toBeCloseTo(2, 1);
    const side = groundHit(relief, [0, 1, 20], [0, 0, -1], 1)!;
    expect(side[2]).toBeGreaterThan(0);
  });
  it("ne trouve rien vers le ciel ou hors de la grille", () => {
    expect(groundHit(relief, [0, 10, 0], [0, 1, 0], 1)).toBeNull();
    expect(groundHit(relief, [100, 10, 100], [0, -1, 0], 1)).toBeNull();
  });
});

describe("relief cuit des Écrins", () => {
  const relief = decodeRelief(data as ReliefData);
  it("couvre le massif avec un nombre de points raisonnable", () => {
    expect(relief.cols * relief.rows).toBe(relief.heights.length);
    expect(relief.heights.length).toBeGreaterThan(30_000);
    expect(relief.heights.length).toBeLessThan(80_000);
    expect(relief.width).toBeGreaterThan(18);
    expect(relief.depth).toBeGreaterThan(15);
  });
  it("culmine près de la Barre des Écrins (4 102 m) : orientation et calage corrects", () => {
    const index = relief.heights.indexOf(relief.max);
    const u = (index % relief.cols) / (relief.cols - 1);
    const v = Math.floor(index / relief.cols) / (relief.rows - 1);
    const [west, south, east, north] = (data as ReliefData).bounds;
    expect(relief.max).toBeGreaterThan(3900);
    expect(relief.max).toBeLessThan(4130);
    expect(relief.min).toBeGreaterThan(700);
    expect(west + u * (east - west)).toBeCloseTo(6.36, 2);
    expect(north - v * (north - south)).toBeCloseTo(44.922, 2);
  });
  it("cite sa source", () => {
    expect((data as ReliefData).source).toMatch(/Mapterhorn/);
  });
});

describe("tracé du fil sur le relief", () => {
  const relief = decodeRelief(data as ReliefData);
  it("la courbe passe par ses points de contrôle, sans saut", () => {
    const samples = sampleSpline([[0.1, 0.1], [0.5, 0.2], [0.6, 0.8], [0.9, 0.9]], 200);
    expect(samples).toHaveLength(200);
    expect(samples[0]).toEqual([0.1, 0.1]);
    expect(samples.at(-1)![0]).toBeCloseTo(0.9, 5);
    for (let i = 1; i < samples.length; i += 1) {
      expect(Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1])).toBeLessThan(0.03);
    }
  });
  it("va de la Barre des Écrins à la Meije sans jamais passer sous le terrain", () => {
    const route = drapedRoute(relief, THREAD_CONTROLS, 400, 0.04, 1);
    expect(route).toHaveLength(400);
    expect(route[0].elevation).toBeGreaterThan(3900);
    expect(route.at(-1)!.elevation).toBeGreaterThan(3500);
    for (const point of route) {
      expect(point.position[1]).toBeGreaterThanOrEqual((point.elevation - relief.min) / 1000);
      for (const value of [point.u, point.v]) {
        expect(value).toBeGreaterThan(0.02);
        expect(value).toBeLessThan(0.98);
      }
    }
  });
});
