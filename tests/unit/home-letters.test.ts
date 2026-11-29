import { describe, expect, it } from "vitest";
import { letterForce, splitLetters } from "@/domain/home/letters";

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
