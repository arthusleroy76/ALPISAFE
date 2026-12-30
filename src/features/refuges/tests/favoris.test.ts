import { describe, expect, it } from "vitest";
import { FAVORITES_MAX, parseFavorites, toggleFavorite, type Favorite } from "@/features/refuges/logique/favoris";

const hut: Favorite = { id: "r000000000001", name: "Refuge fictif", category: "refuge", lat: 45.1, lng: 6.2 };

describe("favoris gardés sur l'appareil", () => {
  it("relit ce qui est bien formé et écarte le reste", () => {
    const raw = JSON.stringify([hut, { ...hut, id: "autre" }, { ...hut, id: "r000000000002", lat: 120 }, null, hut, { ...hut, id: "r000000000003", name: null, category: "gîte" }]);
    expect(parseFavorites(raw)).toEqual([hut]);
    expect(parseFavorites(null)).toEqual([]);
    expect(parseFavorites("{")).toEqual([]);
    expect(parseFavorites('{"id":1}')).toEqual([]);
  });

  it("ajoute puis retire, sans doublon", () => {
    const added = toggleFavorite([], hut);
    expect(added).toEqual([hut]);
    expect(toggleFavorite(added, hut)).toEqual([]);
  });

  it("retire aussi l'ancien identifiant d'une fiche réunie", () => {
    const old = { ...hut, id: "r00000000000a" };
    expect(toggleFavorite([old], hut, [hut.id, old.id])).toEqual([]);
  });

  it("garde les champs utiles seulement et plafonne la liste", () => {
    expect(toggleFavorite([], { ...hut, claims: [] } as Favorite)).toEqual([hut]);
    const full = Array.from({ length: FAVORITES_MAX }, (_, n) => ({ ...hut, id: `r${String(n).padStart(12, "0")}` }));
    expect(toggleFavorite(full, { ...hut, id: "rffffffffffff" })).toHaveLength(FAVORITES_MAX);
  });
});
