import { describe, expect, it } from "vitest";
import { letterEase, letterForce, splitLetters } from "@/features/accueil/logique/letters";

describe("letterForce : attraction de la souris sur une lettre", () => {
  it("est totale sous le pointeur et nulle au-delà du rayon", () => {
    expect(letterForce(0, 0, 100)).toBe(1);
    expect(letterForce(100, 0, 100)).toBe(0);
    expect(letterForce(60, 80, 100)).toBe(0);
    expect(letterForce(200, 200, 100)).toBe(0);
  });
  it("décroît en douceur avec la distance", () => {
    expect(letterForce(50, 0, 100)).toBe(0.25);
    expect(letterForce(20, 0, 100)).toBeGreaterThan(letterForce(40, 0, 100));
  });
});

describe("splitLetters", () => {
  it("découpe en mots et en lettres numérotées, accents et apostrophes compris", () => {
    expect(splitLetters("Là d’y")).toEqual([
      [{ char: "L", index: 0 }, { char: "à", index: 1 }],
      [{ char: "d", index: 2 }, { char: "’", index: 3 }, { char: "y", index: 4 }],
    ]);
  });
});

describe("letterEase : la même allure à toute cadence d'images", () => {
  const left = (frame: number) => {
    let force = 1;
    for (let time = 0; time < 1000; time += frame) force -= force * letterEase(frame);
    return force;
  };
  it("avance d'un cinquième par image à 60 images par seconde", () => {
    expect(letterEase(1000 / 60)).toBeCloseTo(0.2, 2);
  });
  it("revient au repos en une seconde, même à cinq images par seconde", () => {
    expect(left(1000 / 60)).toBeLessThan(0.004);
    expect(left(200)).toBeLessThan(0.004);
  });
});
