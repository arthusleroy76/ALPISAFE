import { describe, expect, it } from "vitest";
import { coverageOf } from "@/features/meteo-avalanches/avalanches/logique/coverage";

const at = (lat: number, lng: number) => coverageOf({ lat, lng });

describe("source de bulletin d'après la position", () => {
  it("Suisse : SLF", () => {
    expect(at(47.37, 8.54).source).toBe("slf");
    expect(at(46.02, 7.75).source).toBe("slf");
    expect(at(46.8, 9.83).source).toBe("slf");
  });
  it("Tyrol, Haut-Adige, Trentin, Carinthie : Euregio", () => {
    expect(at(47.26, 11.39).source).toBe("euregio");
    expect(at(46.5, 11.35).source).toBe("euregio");
    expect(at(46.07, 11.12).source).toBe("euregio");
    expect(at(46.62, 14.31).source).toBe("euregio");
  });
  it("France (Alpes, Pyrénées, Corse) : Météo-France", () => {
    expect(at(45.19, 5.72).source).toBe("france");
    expect(at(45.92, 6.87).source).toBe("france");
    expect(at(43.09, -0.05).source).toBe("france");
    expect(at(42.4, 9.1).source).toBe("france");
  });
  it("hors des sources branchées : aucune source, la région n'est nommée que si elle est connue", () => {
    expect(at(47.49, 11.09)).toEqual({ source: null, area: "Bavière" });
    expect(at(46.37, 13.79)).toEqual({ source: null, area: "Slovénie" });
    expect(at(46.25, 14.6)).toEqual({ source: null, area: "Slovénie" });
    expect(at(47.8, 13.04)).toEqual({ source: null, area: "Autriche (hors Tyrol et Carinthie)" });
    expect(at(47.25, 9.9)).toEqual({ source: null, area: "Autriche (hors Tyrol et Carinthie)" });
    expect(at(46.5, 13.58)).toEqual({ source: null, area: "Italie, hors des zones de bulletin" });
    expect(at(40.4, -3.7)).toEqual({ source: null, area: null });
  });
});
