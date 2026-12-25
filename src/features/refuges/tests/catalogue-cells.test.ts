import { describe, expect, it } from "vitest";
import { cellBbox, cellOf, cellsFor, ZONES } from "@/features/refuges/logique/catalogue/cells";

describe("cases d'un degré", () => {
  it("nomme la case d'un point, à l'est, à l'ouest et sur le bord", () => {
    expect(cellOf(45.9, 6.8)).toBe("N45E006");
    expect(cellOf(42.7, -0.4)).toBe("N42W001");
    expect(cellOf(46, 7)).toBe("N46E007");
  });

  it("rend le rectangle d'une case", () => {
    expect(cellBbox("N45E006")).toEqual([6, 45, 7, 46]);
    expect(cellBbox("N42W001")).toEqual([-1, 42, 0, 43]);
  });

  it("liste les cases d'un rectangle", () => {
    expect(cellsFor([6.5, 45.5, 7.2, 46.1])).toEqual(["N45E006", "N45E007", "N46E006", "N46E007"]);
    expect(cellsFor([6.2, 45.2, 6.3, 45.3])).toEqual(["N45E006"]);
  });

  it("les zones couvrent les deux massifs sans case en double", () => {
    const all = ZONES.flatMap((zone) => zone.cells);
    expect(new Set(all).size).toBe(all.length);
    for (const cell of ["N45E006", "N46E013", "N47E011", "N43E007", "N42E001", "N42W001"]) expect(all).toContain(cell);
    expect(ZONES.map((zone) => zone.countries)).toEqual([["FR", "MC", "CH", "LI", "IT", "DE", "AT", "SI"], ["FR", "ES", "AD"]]);
  });
});
