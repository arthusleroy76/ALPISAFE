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
  const base = { choice: null, tab: "sortie", step: "objectif", hasTrack: true } as const;

  it("sans choix, la carte est latérale", () => {
    expect(shownSize(base)).toBe("side");
    expect(shownSize({ ...base, tab: "meteo" })).toBe("side");
    expect(shownSize({ ...base, tab: "trace" })).toBe("side");
  });

  it("sans choix, elle est masquée à Équipe et Fiche, seulement dans Préparer et avec une trace", () => {
    expect(shownSize({ ...base, step: "equipe" })).toBe("hidden");
    expect(shownSize({ ...base, step: "fiche" })).toBe("hidden");
    expect(shownSize({ ...base, step: "equipe", hasTrack: false })).toBe("side");
    expect(shownSize({ ...base, step: "conditions" })).toBe("side");
    expect(shownSize({ ...base, tab: "meteo", step: "equipe" })).toBe("side");
  });

  it("le choix de la personne l'emporte, pour toutes les étapes", () => {
    expect(shownSize({ ...base, choice: "side", step: "equipe" })).toBe("side");
    expect(shownSize({ ...base, choice: "hidden", step: "objectif" })).toBe("hidden");
    expect(shownSize({ ...base, choice: "large", step: "equipe" })).toBe("large");
  });

  it("masquée ne vaut que sur un onglet de lecture", () => {
    expect(shownSize({ ...base, choice: "hidden", tab: "trace" })).toBe("side");
    expect(shownSize({ ...base, choice: "hidden", tab: "explorer" })).toBe("side");
    expect(shownSize({ ...base, choice: "hidden", tab: "meteo" })).toBe("hidden");
  });

  it("agrandie vaut sur tous les onglets", () => {
    for (const tab of ["trace", "sortie", "explorer", "meteo"] as const) expect(shownSize({ ...base, choice: "large", tab })).toBe("large");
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
