import { describe, expect, it } from "vitest";
import { clampTurn, flightPose, MAX_TURN, portraitDistance, posePosition, verticalFov, type CameraRig } from "@/domain/home/camera";

const rig: CameraRig = {
  start: { azimuth: 10, elevation: 20, distance: 30, target: [0, 1, 0] },
  end: { azimuth: -30, elevation: 40, distance: 14, target: [2, 0.5, 3] },
};

describe("flightPose", () => {
  it("part de la vue large et finit sur la vue rapprochée", () => {
    expect(flightPose(rig, 0)).toEqual(rig.start);
    expect(flightPose(rig, 1)).toEqual(rig.end);
    expect(flightPose(rig, -2)).toEqual(rig.start);
    expect(flightPose(rig, 5)).toEqual(rig.end);
  });
  it("s'approche sans jamais reculer", () => {
    let previous = flightPose(rig, 0).distance;
    for (let p = 0.05; p <= 1; p += 0.05) {
      const { distance } = flightPose(rig, p);
      expect(distance).toBeLessThanOrEqual(previous);
      previous = distance;
    }
  });
  it("ajoute la rotation choisie au début puis la ramène à zéro pour le raccord du fil", () => {
    const offset = { azimuth: 25, elevation: 3 };
    expect(flightPose(rig, 0, offset).azimuth).toBe(35);
    expect(flightPose(rig, 0, offset).elevation).toBe(23);
    expect(flightPose(rig, 0.4, offset).azimuth - flightPose(rig, 0.4).azimuth).toBeCloseTo(25, 5);
    expect(flightPose(rig, 1, offset)).toEqual(rig.end);
  });
});

describe("posePosition", () => {
  it("place la caméra autour de sa cible, à la bonne distance", () => {
    const south = posePosition({ azimuth: 0, elevation: 0, distance: 10, target: [1, 2, 3] });
    expect(south[0]).toBeCloseTo(1, 5);
    expect(south[1]).toBeCloseTo(2, 5);
    expect(south[2]).toBeCloseTo(13, 5);
    const above = posePosition({ azimuth: 90, elevation: 30, distance: 10, target: [0, 0, 0] });
    expect(above[0]).toBeCloseTo(8.66, 2);
    expect(above[1]).toBeCloseTo(5, 5);
    expect(above[2]).toBeCloseTo(0, 5);
  });
});

describe("cadrage", () => {
  it("élargit le champ vertical sur un écran en hauteur", () => {
    expect(verticalFov(1.6)).toBe(verticalFov(2.4));
    expect(verticalFov(0.5)).toBeGreaterThan(verticalFov(1.6));
    expect(verticalFov(0.2)).toBeLessThanOrEqual(65);
  });
  it("recule un peu sur un écran en hauteur", () => {
    expect(portraitDistance(1.6)).toBe(1);
    expect(portraitDistance(0.5)).toBeGreaterThan(1);
    expect(portraitDistance(0.1)).toBeLessThanOrEqual(1.35);
  });
  it("borne la rotation à la main", () => {
    expect(clampTurn(200)).toBe(MAX_TURN);
    expect(clampTurn(-200)).toBe(-MAX_TURN);
    expect(clampTurn(5)).toBe(5);
  });
});
