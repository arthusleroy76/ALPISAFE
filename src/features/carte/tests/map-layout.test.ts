import { describe, expect, it } from "vitest";
import { isReadingTab, shownSize, viewKey } from "@/features/carte/logique/layout";

describe("onglets de lecture", () => {
  it("seuls Préparer et Météo se lisent", () => {
    expect(isReadingTab("sortie")).toBe(true);
    expect(isReadingTab("meteo")).toBe(true);
    expect(isReadingTab("trace")).toBe(false);
    expect(isReadingTab("explorer")).toBe(false);
  });
});

describe("taille de la carte affichée", () => {
  const base = { choice: null, tab: "sortie" } as const;

  it("sans choix, la carte est latérale", () => {
    expect(shownSize(base)).toBe("side");
    expect(shownSize({ ...base, tab: "meteo" })).toBe("side");
    expect(shownSize({ ...base, tab: "trace" })).toBe("side");
  });

  it("sans choix, elle est affichée à toutes les étapes, Équipe et Fiche comprises", () => {
    expect(shownSize({ choice: null, tab: "sortie" })).toBe("side");
    expect(shownSize({ choice: null, tab: "meteo" })).toBe("side");
  });

  it("le choix de la personne l'emporte, pour toutes les étapes", () => {
    expect(shownSize({ ...base, choice: "side" })).toBe("side");
    expect(shownSize({ ...base, choice: "hidden" })).toBe("hidden");
    expect(shownSize({ ...base, choice: "large" })).toBe("large");
  });

  it("masquée vaut sur tous les onglets", () => {
    expect(shownSize({ choice: "hidden", tab: "trace" })).toBe("hidden");
    expect(shownSize({ choice: "hidden", tab: "explorer" })).toBe("hidden");
    expect(shownSize({ choice: "hidden", tab: "meteo" })).toBe("hidden");
  });
});

describe("clé de vue", () => {
  it("l'étape ne compte que dans Préparer", () => {
    expect(viewKey("sortie", "equipe")).toBe("sortie:equipe");
    expect(viewKey("sortie", "objectif")).not.toBe(viewKey("sortie", "equipe"));
    expect(viewKey("meteo", "equipe")).toBe("meteo");
    expect(viewKey("trace", "fiche")).toBe("trace");
    expect(viewKey("explorer", "objectif")).toBe("explorer");
  });
});
