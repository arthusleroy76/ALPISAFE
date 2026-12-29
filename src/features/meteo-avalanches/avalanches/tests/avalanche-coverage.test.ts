import { describe, expect, it } from "vitest";
import { coverageOf, hasNoFrenchBulletin } from "@/features/meteo-avalanches/avalanches/logique/coverage";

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
    expect(at(46.5, 13.58)).toEqual({ source: null, area: null });
    expect(at(40.4, -3.7)).toEqual({ source: null, area: null });
  });
});

describe("massifs français sans bulletin d'avalanche", () => {
  it.each([
    ["Vosges", 48.07, 6.88], ["Jura", 46.48, 6.06], ["Jura", 46.77, 6.35], ["Massif central", 45.53, 2.81], ["Massif central", 44.91, 4.18],
  ])("nomme le %s (%f, %f)", (area, lat, lng) => {
    expect(at(lat, lng)).toEqual({ source: null, area });
    expect(hasNoFrenchBulletin(at(lat, lng).area)).toBe(true);
  });
  it("ne prend pas la Bavière, la Slovénie ni un lieu sans nom pour l'un d'eux", () => {
    for (const area of [at(47.5, 11.0).area, at(46.3, 14.5).area, at(48.85, 2.35).area]) expect(hasNoFrenchBulletin(area)).toBe(false);
  });
});

describe("frontière dans le Jura", () => {
  it.each([
    ["La Chaux-de-Fonds", 47.1, 6.83], ["Le Locle", 47.056, 6.75], ["La Dôle", 46.425, 6.1], ["Sainte-Croix", 46.82, 6.5],
    ["La Brévine", 46.98, 6.61], ["Saignelégier", 47.256, 6.996], ["Les Verrières", 46.905, 6.48], ["Chasseron", 46.851, 6.54],
    ["Vallorbe", 46.712, 6.38], ["Nyon", 46.383, 6.24], ["Genève", 46.2, 6.146], ["Porrentruy", 47.416, 7.075],
  ])("%s est en Suisse : SLF", (_, lat, lng) => {
    expect(at(lat, lng).source).toBe("slf");
  });

  it.each([
    ["Crêt de la Neige", 46.27, 5.94], ["Reculet", 46.258, 5.9], ["Colomby de Gex", 46.31, 5.99], ["Les Rousses", 46.485, 6.06],
    ["Mont d’Or", 46.727, 6.36], ["Pontarlier", 46.904, 6.354], ["Morteau", 47.058, 6.607], ["Gex", 46.333, 6.058],
  ])("%s est en France, dans le Jura, sans bulletin", (_, lat, lng) => {
    expect(at(lat, lng)).toEqual({ source: null, area: "Jura" });
  });

  it("le Chablais reste couvert par Météo-France", () => {
    expect(at(46.37, 6.48).source).toBe("france");
    expect(at(46.2, 6.6).source).toBe("france");
  });
});
