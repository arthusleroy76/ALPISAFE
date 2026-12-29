import { describe, expect, it } from "vitest";
import type { TrackPoint, TrackSegment } from "@/shared/gpx/types";
import { buildProfile, decimate, indexAtDistance, nearestSample, stepIndex } from "@/shared/trace/profile";
import { haversineM } from "@/shared/trace/stats";

const p = (lat: number, lon: number, ele: number | null = null): TrackPoint => ({ lat, lon, ele, time: null });
const seg = (...points: TrackPoint[]): TrackSegment => ({ source: "track", name: null, points });

describe("buildProfile", () => {
  it("cumule la distance et ne rajoute rien entre deux segments", () => {
    const step = haversineM(p(45, 6), p(45.001, 6));
    const samples = buildProfile([seg(p(45, 6, 1), p(45.001, 6, 2)), seg(p(46, 7, 3), p(46.001, 7, 4))]);
    expect(samples.map((s) => s.seg)).toEqual([0, 0, 1, 1]);
    expect(samples[1].d).toBeCloseTo(step, 3);
    expect(samples[2].d).toBe(samples[1].d);
    expect(samples[3].d).toBeCloseTo(2 * step, 3);
  });
});

describe("indexAtDistance", () => {
  const samples = buildProfile([seg(p(45, 6), p(45.001, 6), p(45.002, 6), p(45.003, 6))]);
  it("retourne le point le plus proche d'une distance", () => {
    expect(indexAtDistance(samples, samples[2].d + 1)).toBe(2);
    expect(indexAtDistance(samples, samples[2].d - 1)).toBe(2);
  });
  it("borne aux extrémités", () => {
    expect(indexAtDistance(samples, -10)).toBe(0);
    expect(indexAtDistance(samples, 1e9)).toBe(3);
  });
  it("renvoie -1 sans point", () => {
    expect(indexAtDistance([], 10)).toBe(-1);
  });
});

describe("nearestSample", () => {
  it("trouve le point de la trace le plus proche d'une position", () => {
    const samples = buildProfile([seg(p(45, 6), p(45.001, 6), p(45.002, 6))]);
    const hit = nearestSample(samples, 6.0001, 45.00105);
    expect(hit?.index).toBe(1);
    expect(hit?.distanceM).toBeLessThan(15);
  });
  it("renvoie null sans point", () => {
    expect(nearestSample([], 6, 45)).toBeNull();
  });
});

describe("decimate", () => {
  it("garde tout quand la trace est courte", () => {
    const samples = buildProfile([seg(p(45, 6, 1), p(45.001, 6, 2), p(45.002, 6, 3))]);
    expect(decimate(samples, 100)).toEqual([0, 1, 2]);
  });
  it("réduit une longue trace en gardant les sommets, les creux et les bords de segment", () => {
    const first = Array.from({ length: 2000 }, (_, i) => p(45 + i * 1e-5, 6, i === 777 ? 3000 : 1000));
    const second = Array.from({ length: 2000 }, (_, i) => p(46 + i * 1e-5, 6, i === 1234 ? 200 : 1000));
    const samples = buildProfile([seg(...first), seg(...second)]);
    const kept = decimate(samples, 400);
    expect(kept.length).toBeLessThanOrEqual(420);
    expect(kept).toEqual([...new Set(kept)].sort((a, b) => a - b));
    expect(kept).toEqual(expect.arrayContaining([0, 777, 1999, 2000, 3234, 3999]));
  });
});

describe("stepIndex (clavier sur le profil)", () => {
  const sparse = buildProfile([seg(p(45, 6), p(45.01, 6), p(45.02, 6))]);
  const total = sparse[2].d;

  it("avance ou recule d’un point quand le pas demandé retombe sur le point courant", () => {
    expect(stepIndex(sparse, 0, total / 100, 1)).toBe(1);
    expect(stepIndex(sparse, 1, sparse[1].d + total / 10, 1)).toBe(2);
    expect(stepIndex(sparse, 2, total - total / 100, -1)).toBe(1);
  });
  it("reste aux deux bouts", () => {
    expect(stepIndex(sparse, 2, total, 1)).toBe(2);
    expect(stepIndex(sparse, 0, 0, -1)).toBe(0);
  });
  it("garde le pas demandé quand il change de point", () => {
    expect(stepIndex(sparse, 0, total, 1)).toBe(2);
  });
  it("sans point choisi, prend le point du pas demandé", () => {
    expect(stepIndex(sparse, null, total / 100, 1)).toBe(0);
  });
  it("franchit une coupure, où deux points ont la même distance", () => {
    const cut = buildProfile([seg(p(45, 6), p(45.01, 6)), seg(p(45.02, 6), p(45.03, 6))]);
    let at = 0;
    const seen = [at];
    for (let i = 0; i < 3; i += 1) {
      at = stepIndex(cut, at, cut[at].d + cut[3].d / 100, 1);
      seen.push(at);
    }
    expect(seen).toEqual([0, 1, 2, 3]);
  });
});
