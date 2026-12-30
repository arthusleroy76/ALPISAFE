import { describe, expect, it } from "vitest";
import { clampTurn, glide, MAX_TURN, portraitDistance, posePosition, verticalFov } from "@/features/accueil/logique/camera";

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

describe("glide : un mouvement amorti, sans à-coup", () => {
  const run = (frame: number, seconds: number) => {
    const path = [0];
    let [value, speed] = [0, 0];
    for (let i = 0; i < Math.round(seconds / frame); i += 1) {
      [value, speed] = glide(value, speed, 1, frame);
      path.push(value);
    }
    return path;
  };
  it("démarre en douceur, prend son temps, puis arrive sans dépasser", () => {
    const path = run(1 / 60, 1.8);
    expect(path[1]).toBeLessThan(0.02);
    expect(path[30]).toBeLessThan(0.65); // une demi-seconde après un cran, le mouvement est encore ample et lent
    expect(Math.max(...path)).toBeLessThanOrEqual(1);
    expect(path.at(-1)!).toBeGreaterThan(0.98);
  });
  it("donne le même mouvement à 10 comme à 60 images par seconde", () => {
    expect(run(1 / 10, 0.5).at(-1)!).toBeCloseTo(run(1 / 60, 0.5).at(-1)!, 6);
  });
});
