import { describe, expect, it } from "vitest";
import { askedPreparation, keptAt } from "@/features/hors-ligne/logique/read-request";

describe("préparation demandée à la page de repli", () => {
  it("lit la sortie et l'étape d'une adresse du parcours", () => {
    expect(askedPreparation("/fr/preparer/relire", "?sortie=a%20b")).toEqual({ id: "a b", step: "relire" });
    expect(askedPreparation("/fr/preparer/meteo", "?sortie=x")).toEqual({ id: "x", step: "meteo" });
    expect(askedPreparation("/fr/preparer", "?sortie=x")).toEqual({ id: "x", step: "lieu" });
  });

  it("sur la page de repli elle-même ou une étape inconnue, l'étape n'est pas dite", () => {
    expect(askedPreparation("/fr/hors-ligne", "?sortie=x")).toEqual({ id: "x", step: null });
    expect(askedPreparation("/fr/preparer/inconnue", "?sortie=x")).toEqual({ id: "x", step: null });
  });

  it("sans identifiant, ou hors du parcours, rien n'est demandé", () => {
    expect(askedPreparation("/fr/preparer/relire", "")).toBeNull();
    expect(askedPreparation("/fr/preparer/relire", "?sortie=")).toBeNull();
    expect(askedPreparation("/fr/carte", "?sortie=x")).toBeNull();
    expect(askedPreparation("/fr/preparerait", "?sortie=x")).toBeNull();
  });
});

describe("heure de la copie gardée", () => {
  it("s'écrit à l'heure de l'appareil", () => {
    expect(keptAt(new Date(2026, 11, 23, 14, 5).toISOString())).toBe("le 23 décembre à 14\u00a0h\u00a005");
  });

  it("une date illisible ne fait pas planter la page", () => {
    expect(keptAt("n’importe quoi")).toBeNull();
  });
});
