import { describe, expect, it } from "vitest";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import { covers, listed, toFeatures } from "@/features/refuges/logique/catalogue/view";
import { catalogueTexts as t } from "@/shared/i18n/fr-refuges-catalogue";
import { claim } from "./fixtures-catalogue";

const point = (id: string, name: string | null, lat: number, lng: number): Point => ({
  id, name, category: "cabane", lat, lng, altitude: null, countries: ["FR"], massif: null, aliases: [], winterRoom: [], missing: false, claims: [],
});
const points = [point("z", "Zed", 45, 6), point("sans", null, 45.1, 6.1), point("a", "Alpha", 46, 7)];
const ids = (rows: ReturnType<typeof listed>) => rows.map((row) => row.point.id);

describe("liste et carte", () => {
  it("par nom, les sans-nom à la fin", () => {
    expect(ids(listed(points, null, null))).toEqual(["a", "z", "sans"]);
  });

  it("un guillemet ou une parenthèse en tête de nom ne le fait pas passer devant", () => {
    const quoted = [point("z", "Zed", 45, 6), point("l", "\"Là de Gàvet\"", 45, 6), point("m", "(Mir)", 45, 6), point("a", "Alpha", 46, 7)];
    expect(ids(listed(quoted, null, null))).toEqual(["a", "l", "m", "z"]);
  });

  it("seulement la partie visible de la carte quand elle est donnée", () => {
    expect(ids(listed(points, [5.9, 44.9, 6.2, 45.2], null))).toEqual(["z", "sans"]);
  });

  it("au plus près d'abord quand la position est connue", () => {
    const rows = listed(points, null, { lat: 45.1, lng: 6.1 });
    expect(ids(rows)).toEqual(["sans", "z", "a"]);
    expect(rows[0].distanceM).toBe(0);
    expect(listed(points, null, null)[0].distanceM).toBeNull();
  });

  it("depuis le centre de la carte, au plus près de lui, sans distance à afficher", () => {
    const rows = listed(points, null, null, { lat: 45.1, lng: 6.1 });
    expect(ids(rows)).toEqual(["sans", "z", "a"]);
    expect(rows.map((row) => row.distanceM)).toEqual([null, null, null]);
  });

  it("la position de la personne l'emporte sur le centre de la carte", () => {
    const rows = listed(points, null, { lat: 46, lng: 7 }, { lat: 45, lng: 6 });
    expect(ids(rows)).toEqual(["a", "sans", "z"]);
    expect(rows[0].distanceM).toBe(0);
  });

  it("à égale distance du centre, le nom départage", () => {
    const same = [point("sans", null, 45, 6), point("z", "Zed", 45, 6), point("a", "Alpha", 45, 6)];
    expect(ids(listed(same, null, null, { lat: 45.5, lng: 6.5 }))).toEqual(["a", "z", "sans"]);
  });

  it("points de la carte : position, identifiant et catégorie seulement", () => {
    expect(toFeatures(points.slice(0, 1)).features).toEqual([
      { type: "Feature", properties: { id: "z", category: "cabane" }, geometry: { type: "Point", coordinates: [6, 45] } },
    ]);
  });
});

describe("phrases de la fiche", () => {
  it("« oui » et « non » se lisent comme des réponses", () => {
    expect(t.valueOf(claim({ field: "douche", value: "oui" }))).toBe("Oui");
    expect(t.valueOf(claim({ field: "eau", value: "non" }))).toBe("Non");
  });

  it("« vérifié le » seulement avec une date de vérification", () => {
    expect(t.when(claim({ field: "ouverture", value: "ouvert", confirmedOn: "2026-12-01" }))).toBe("OpenStreetMap, vérifié le 1er décembre 2026 selon la source");
    expect(t.when(claim({ field: "ouverture", value: "ouvert", confirmedOn: null, sourceDate: null }))).toBe("OpenStreetMap, date inconnue");
  });
});

describe("zone couverte par le catalogue", () => {
  const cells = { N45E006: 414, N42E003: 0 };

  it("une carte hors de toute case n'est pas couverte", () => {
    expect(covers([2.5, 45.1, 3.5, 45.6], cells)).toBe(false);
  });

  it("une case touchée suffit, même sans structure", () => {
    expect(covers([2.5, 45.1, 6.1, 45.6], cells)).toBe(true);
    expect(covers([3.1, 42.1, 3.2, 42.2], cells)).toBe(true);
  });
});
