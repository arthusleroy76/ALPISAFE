import { describe, expect, it } from "vitest";
import { aroundScope, distanceText, inArea, searchArea, stateLine } from "@/features/refuges/logique/catalogue/around";
import { nearby } from "@/features/refuges/logique/catalogue/corridor";
import { claim, structure, TODAY } from "./fixtures-catalogue";

const place = { kind: "lieu", lat: 45.5, lng: 6.5 };
const massif = { ...place, kind: "massif" };
const segments = [{ points: [{ lat: 45.5, lon: 6.5 }, { lat: 45.51, lon: 6.5 }] }];

describe("refuges autour de la préparation", () => {
  it("trace jointe mais pas encore lue : on attend, sans cercle entre-temps", () => {
    expect(aroundScope(place, true, null, 1000)).toEqual({ kind: "waiting" });
    expect(searchArea(place, true, null)).toBeNull();
  });

  it("trace lue : corridor au rayon choisi, et 3 km pour refuges.info", () => {
    const scope = aroundScope(massif, true, segments, 500);
    expect(scope).toMatchObject({ kind: "track", area: { kind: "track", radiusM: 500 } });
    expect(searchArea(massif, true, segments)).toMatchObject({ kind: "track", radiusM: 3000 });
  });

  it("sans trace : cercle de 8 km autour d'un lieu, rien pour un massif", () => {
    expect(aroundScope(place, false, null, 1000)).toMatchObject({ kind: "center", area: { radiusM: 8000 } });
    expect(aroundScope(massif, false, null, 1000)).toEqual({ kind: "massif" });
    expect(searchArea(massif, false, null)).toMatchObject({ kind: "center" });
  });

  it("fichier sans aucun trait : comme sans trace", () => {
    expect(aroundScope(place, true, [], 1000).kind).toBe("center");
    expect(searchArea(place, true, [])?.kind).toBe("center");
  });

  it("écarte ce qui est hors du rectangle avant de mesurer, sans changer le résultat", () => {
    const scope = aroundScope(place, true, segments, 1000);
    if (scope.kind !== "track") throw new Error("corridor attendu");
    const all = [structure({ id: "pres", lat: 45.505, lng: 6.501 }), structure({ id: "loin", lat: 46.5, lng: 6.5 })];
    expect(inArea(all, scope.area).map((s) => s.id)).toEqual(["pres"]);
    expect(nearby(inArea(all, scope.area), scope.area)).toEqual(nearby(all, scope.area));
  });

  it("dit la distance comme approchée et à vol d'oiseau", () => {
    expect(distanceText(1234)).toBe("environ 1,2 km à vol d’oiseau");
    expect(distanceText(40)).toBe("à moins de 100 m à vol d’oiseau");
    expect(distanceText(160)).toBe("environ 200 m à vol d’oiseau");
  });

  it("écrit « inconnue » quand rien n'est dit", () => {
    expect(stateLine(structure(), "ouverture", TODAY)).toBe("Ouverture : Inconnue (aucune information)");
  });

  it("donne la valeur avec sa fiabilité", () => {
    const hut = structure({ claims: [claim({ field: "gardiennage", value: "garde" })] });
    expect(stateLine(hut, "gardiennage", TODAY)).toBe("Gardiennage : Gardé (déclaré)");
  });

  it("une valeur ancienne ne se lit pas comme actuelle", () => {
    const hut = structure({ claims: [claim({ field: "ouverture", value: "ouvert", confirmedOn: "2024-03-03" })] });
    expect(stateLine(hut, "ouverture", TODAY)).toBe("Ouverture : Inconnue (à actualiser). Dernière information : Ouvert, le 3 mars 2024");
  });
});
