import { describe, expect, it } from "vitest";
import type { TrackPoint, TrackSegment } from "@/domain/gpx/types";
import { computeStats, haversineM, trackBounds } from "@/domain/track/stats";

const p = (lat: number, lon: number, ele: number | null = null): TrackPoint => ({ lat, lon, ele, time: null });
const seg = (...points: TrackPoint[]): TrackSegment => ({ source: "track", name: null, points });

describe("haversineM", () => {
  it("mesure un degré de latitude à environ 111,2 km", () => {
    expect(haversineM(p(45, 6), p(46, 6))).toBeGreaterThan(111_100);
    expect(haversineM(p(45, 6), p(46, 6))).toBeLessThan(111_300);
  });
});

describe("computeStats", () => {
  it("additionne la distance par segment sans compter les coupures", () => {
    const step = haversineM(p(45, 6), p(45.001, 6));
    const stats = computeStats([seg(p(45, 6), p(45.001, 6)), seg(p(46, 7), p(46.001, 7))]);
    expect(stats.distanceM).toBeCloseTo(2 * step, 3);
    expect(stats.segmentCount).toBe(2);
    expect(stats.pointCount).toBe(4);
  });

  it("ignore le bruit d'altitude sous le seuil", () => {
    const noisy = [100, 102, 99, 103, 100].map((ele, i) => p(45 + i / 1000, 6, ele));
    expect(computeStats([seg(...noisy)])).toMatchObject({ ascentM: 0, descentM: 0, ascentThresholdM: 5 });
  });

  it("cumule la montée et la descente au-delà du seuil", () => {
    const pts = [1000, 1010, 1025, 1015, 1020, 990].map((ele, i) => p(45 + i / 1000, 6, ele));
    expect(computeStats([seg(...pts)])).toMatchObject({ ascentM: 30, descentM: 40, minEleM: 990, maxEleM: 1025 });
  });

  it("ne compte pas de dénivelé entre deux segments", () => {
    const stats = computeStats([seg(p(45, 6, 100), p(45.001, 6, 100)), seg(p(45.1, 6, 900), p(45.101, 6, 900))]);
    expect(stats.ascentM).toBe(0);
  });

  it("affiche l'altitude comme absente sans inventer de dénivelé", () => {
    const stats = computeStats([seg(p(45, 6), p(45.001, 6))]);
    expect(stats).toMatchObject({ elevation: "absent", ascentM: null, descentM: null, minEleM: null, maxEleM: null });
  });

  it("marque une altitude partielle et ne relie pas les valeurs séparées par un trou", () => {
    const stats = computeStats([seg(p(45, 6, 100), p(45.001, 6), p(45.002, 6, 500), p(45.003, 6, 520))]);
    expect(stats.elevation).toBe("partial");
    expect(stats.ascentM).toBe(20);
  });
});

describe("trackBounds", () => {
  it("encadre tous les segments", () => {
    expect(trackBounds([seg(p(45, 6), p(45.2, 5.9)), seg(p(44.9, 6.4), p(45.1, 6.1))])).toEqual([
      [5.9, 44.9],
      [6.4, 45.2],
    ]);
  });
});
