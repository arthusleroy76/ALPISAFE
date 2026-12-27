import { describe, expect, it } from "vitest";
import { applyFilters, availableFilters, NO_FILTER, unknownAltitudes, type Filters } from "@/features/refuges/logique/catalogue/filters";
import { VALID_DAYS, type Claim } from "@/features/refuges/logique/catalogue/claims";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import { catalogueTexts } from "@/shared/i18n/fr-refuges-catalogue";
import { claim, TODAY } from "./fixtures-catalogue";

const point = (id: string, part: Partial<Point> = {}): Point => ({
  id, name: null, category: "refuge", lat: 45.5, lng: 6.5, altitude: 2000, countries: ["FR"], massif: null,
  aliases: [], winterRoom: [], missing: false, claims: [], ...part,
});

const points = [
  point("gouter", { name: "Refuge du Goûter", massif: "Mont-Blanc", altitude: 3835, winterRoom: [claim({ field: "espaceHiverExistant", value: "oui" })] }),
  point("rossi", { name: "Bivacco Rossi", aliases: ["Biwak Rossi-Hütte"], category: "bivouac", countries: ["IT"], altitude: null }),
  point("sans-nom", { category: "abri", massif: "Vanoise", altitude: 1500, countries: ["FR", "IT"] }),
];

const ids = (filters: Partial<Filters>, list = points) => applyFilters(list, { ...NO_FILTER, ...filters }, TODAY).map((p) => p.id);

describe("filtres du catalogue", () => {
  it("sans filtre, tout", () => expect(ids({})).toEqual(["gouter", "rossi", "sans-nom"]));

  it.each([
    ["GOUTER", ["gouter"]],
    ["refuge gouter", ["gouter"]],
    ["rifugio rossi", ["rossi"]],
    ["hutte", ["rossi"]],
    ["  ", ["gouter", "rossi", "sans-nom"]],
    ["refuge", ["gouter"]],
    ["inexistant", []],
  ])("recherche « %s » sans accents ni casse, sur les noms et autres noms", (query, expected) => {
    expect(ids({ query })).toEqual(expected);
  });

  it("type, pays, massif et espace hiver", () => {
    expect(ids({ categories: ["bivouac", "abri"] })).toEqual(["rossi", "sans-nom"]);
    expect(ids({ country: "IT" })).toEqual(["rossi", "sans-nom"]);
    expect(ids({ massif: "Vanoise" })).toEqual(["sans-nom"]);
    expect(ids({ winterRoom: true })).toEqual(["gouter"]);
  });

  it("une altitude inconnue n'entre pas dans un filtre d'altitude, et elle est comptée", () => {
    expect(ids({ altitudeMin: 1500, altitudeMax: 2000 })).toEqual(["sans-nom"]);
    expect(unknownAltitudes(points, { ...NO_FILTER, altitudeMin: 1500 }, TODAY)).toBe(1);
    expect(unknownAltitudes(points, { ...NO_FILTER, altitudeMin: 1500, country: "FR" }, TODAY)).toBe(0);
    expect(unknownAltitudes(points, NO_FILTER, TODAY)).toBe(0);
  });

  it("local d'hiver : le filtre dit comme la fiche au jour de la personne", () => {
    const room = (id: string, ...parts: Partial<Claim>[]) =>
      point(id, { winterRoom: parts.map((part) => claim({ field: "espaceHiverExistant", value: "oui", level: "importe", confirmedOn: null, ...part })) });
    const list = [
      room("recent", { sourceDate: "2025-06-01" }),
      room("vieux", { sourceDate: "2020-01-01" }),
      room("sans-date", { sourceDate: null }),
      room("confirme", { sourceDate: "2020-01-01", confirmedOn: "2026-01-01" }),
      room("contredit", {}, { value: "non", source: "refuges.info" }),
      room("ancien-non", {}, { value: "non", source: "refuges.info", sourceDate: "2020-01-01" }),
    ];
    expect(ids({ winterRoom: true }, list)).toEqual(["recent", "confirme", "ancien-non"]);
  });

  it("local d'hiver : une capacité en cours vaut signalement, sauf « non » écrit par une source", () => {
    const capacity = (part: Partial<Claim> = {}) =>
      claim({ field: "capaciteHiver", value: "6", level: "importe", confirmedOn: null, sourceDate: "2025-06-01", ...part });
    const room = (value: string, part: Partial<Claim> = {}) =>
      claim({ field: "espaceHiverExistant", value, level: "importe", confirmedOn: null, sourceDate: "2025-06-01", ...part });
    const old = { sourceDate: "2020-01-01" };
    const list = [
      point("capacite", { winterRoom: [capacity()] }),
      point("capacite-vieille", { winterRoom: [capacity(old)] }),
      point("capacite-non", { winterRoom: [capacity(), room("non")] }),
      point("capacite-ancien-non", { winterRoom: [capacity(), room("non", old)] }),
      point("deux-capacites", { winterRoom: [capacity(), capacity({ value: "12", source: "refuges.info" })] }),
      point("oui-seul", { winterRoom: [room("oui")] }),
      point("oui-vieux-capacite", { winterRoom: [room("oui", old), capacity()] }),
    ];
    expect(ids({ winterRoom: true }, list)).toEqual(["capacite", "deux-capacites", "oui-seul", "oui-vieux-capacite"]);
  });

  const fresh = point("frais", { claims: [claim({ field: "ouverture", value: "ouvert" })] });
  const old = point("vieux", { claims: [claim({ field: "ouverture", value: "ouvert", confirmedOn: "2026-01-01" })] });

  it("un état ancien ne passe pas le filtre de sa valeur", () => {
    expect(ids({ states: { ouverture: "ouvert" } }, [fresh, old])).toEqual(["frais"]);
    expect(ids({ states: { ouverture: "inconnu" } }, [fresh, old])).toEqual(["vieux"]);
  });

  it("fiabilité : sur l'état filtré, sinon sur l'un des six", () => {
    expect(ids({ reliability: "a-actualiser" }, [fresh, old])).toEqual(["vieux"]);
    expect(ids({ reliability: "declare", states: { ouverture: "ouvert" } }, [fresh, old])).toEqual(["frais"]);
    expect(ids({ reliability: "a-actualiser", states: { ouverture: "ouvert" } }, [fresh, old])).toEqual([]);
  });

  it("filtres proposés : pays et massifs présents, états et fiabilités seulement s'ils sont connus", () => {
    expect(availableFilters(points, TODAY)).toEqual({ countries: ["FR", "IT"], massifs: ["Mont-Blanc", "Vanoise"], states: [], reliabilities: [] });
    expect(availableFilters([fresh, old], TODAY)).toMatchObject({ states: ["ouverture"], reliabilities: ["declare", "a-actualiser"] });
    expect(availableFilters([old], TODAY)).toMatchObject({ states: [], reliabilities: ["a-actualiser"] });
  });
});

it("l'aide du local d'hiver dit l'âge à partir duquel un signalement est écarté", () => {
  expect(VALID_DAYS.espaceHiverExistant).toBe(2 * 365);
  expect(catalogueTexts.winterRoomHint).toContain("plus de 2 ans");
});
