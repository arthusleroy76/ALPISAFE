import { describe, expect, it } from "vitest";
import type { RouteSummary } from "@/features/itineraires/logique/c2c";
import { applyFilters, filterOptions, NO_FILTERS, type RouteFilters } from "@/features/itineraires/logique/filters";
import { GRADE_ORDER } from "@/features/itineraires/logique/scale-order";

const route = (id: number, over: Partial<RouteSummary> = {}): RouteSummary => ({
  source: "c2c", id, name: `r${id}`, activities: ["hiking"], grades: [], heightDiffUp: null, elevationMax: null,
  hasGeometry: true, bbox: null, at: null, ...over,
});
const ids = (list: RouteSummary[]) => list.map((r) => r.id);
const withFilters = (over: Partial<RouteFilters>): RouteFilters => ({ ...NO_FILTERS, ...over });

const list = [
  route(1, { activities: ["skitouring"], grades: [{ scale: "ski, Labande globale", value: "PD+" }], heightDiffUp: 1200, elevationMax: 3100 }),
  route(2, { activities: ["skitouring"], grades: [{ scale: "ski, Labande globale", value: "AD" }], heightDiffUp: 900, elevationMax: 2800 }),
  route(3, { activities: ["hiking"], grades: [{ scale: "T (CAS)", value: "T3" }], heightDiffUp: 600, elevationMax: null }),
  route(4, { source: "osm", activities: ["hiking"] }),
  route(5, { activities: ["hiking", "snowshoeing"], grades: [{ scale: "T (CAS)", value: "T2" }], heightDiffUp: null, elevationMax: 2200 }),
];

const sorted = (scale: string, values: string[]) => [...values].sort((a, b) => GRADE_ORDER.compare(scale, a, b));

describe("ordre des degrés", () => {
  it("ordonne une échelle de lettres, avec − et +", () => {
    expect(sorted("ski, Labande globale", ["AD", "F", "PD+", "D", "PD", "PD-", "TD"])).toEqual(["F", "PD-", "PD", "PD+", "AD", "D", "TD"]);
  });
  it("ordonne T1 à T6 et des chiffres suivis d'une lettre", () => {
    expect(sorted("T (CAS)", ["T3", "T6", "T1", "T2"])).toEqual(["T1", "T2", "T3", "T6"]);
    expect(sorted("libre", ["6b", "5c", "6a+", "6a"])).toEqual(["5c", "6a", "6a+", "6b"]);
  });
  it("ordonne les degrés d'engagement en chiffres romains", () => {
    expect(sorted("engagement", ["IV", "II", "III", "I"])).toEqual(["I", "II", "III", "IV"]);
  });
});

describe("filterOptions", () => {
  it("ne propose que ce que les résultats contiennent, chaque cotation sous le nom de son échelle", () => {
    const options = filterOptions(list, GRADE_ORDER);
    expect(options.activities).toEqual(["hiking", "skitouring", "snowshoeing"]);
    expect(options.scales).toEqual([
      { scale: "ski, Labande globale", values: ["PD+", "AD"] },
      { scale: "T (CAS)", values: ["T2", "T3"] },
    ]);
    expect(options.diffUp).toEqual({ min: 600, max: 1200 });
    expect(options.elevationMax).toEqual({ min: 2200, max: 3100 });
  });
  it("rend des plages vides quand aucune source ne donne la valeur", () => {
    const options = filterOptions([route(1), route(2)], GRADE_ORDER);
    expect(options.diffUp).toBeNull();
    expect(options.scales).toEqual([]);
  });
});

describe("applyFilters", () => {
  it("sans filtre, tout passe et rien n'est compté à part", () => {
    const out = applyFilters(list, NO_FILTERS, GRADE_ORDER);
    expect(ids(out.shown)).toEqual([1, 2, 3, 4, 5]);
    expect(out.active).toEqual([]);
    expect(out.missing).toEqual({});
  });

  it("l'activité garde les itinéraires qui la portent", () => {
    expect(ids(applyFilters(list, withFilters({ activity: "skitouring" }), GRADE_ORDER).shown)).toEqual([1, 2]);
    expect(ids(applyFilters(list, withFilters({ activity: "snowshoeing" }), GRADE_ORDER).shown)).toEqual([5]);
  });

  it("le dénivelé : un itinéraire sans la valeur n'est jamais supposé, il est compté à part", () => {
    const out = applyFilters(list, withFilters({ diffUp: { min: 800, max: null } }), GRADE_ORDER);
    expect(ids(out.shown)).toEqual([1, 2]);
    expect(out.missing.diffUp).toBe(2);
    expect(out.active).toEqual(["diffUp"]);
  });

  it("les montrer fait entrer ceux sans valeur, sans les dire dans la plage", () => {
    const out = applyFilters(list, withFilters({ diffUp: { min: 800, max: 1000 }, showMissing: { diffUp: true } }), GRADE_ORDER);
    expect(ids(out.shown)).toEqual([2, 4, 5]);
  });

  it("altitude maximale : bornes incluses", () => {
    const out = applyFilters(list, withFilters({ elevationMax: { min: 2200, max: 2800 } }), GRADE_ORDER);
    expect(ids(out.shown)).toEqual([2, 5]);
    expect(out.missing.elevationMax).toBe(2);
  });

  it("une cotation se filtre dans son échelle seulement, jamais d'une échelle à l'autre", () => {
    const out = applyFilters(list, withFilters({ scale: "T (CAS)", gradeFrom: "T3", gradeTo: "" }), GRADE_ORDER);
    expect(ids(out.shown)).toEqual([3]);
    // 1, 2 (autre échelle) et 4 (non coté) n'ont pas de cotation dans cette échelle.
    expect(out.missing.grade).toBe(3);
  });

  it("une plage de cotations : de PD+ à AD", () => {
    const out = applyFilters(list, withFilters({ scale: "ski, Labande globale", gradeFrom: "PD", gradeTo: "PD+" }), GRADE_ORDER);
    expect(ids(out.shown)).toEqual([1]);
  });

  it("les critères se cumulent, et le compte à part tient compte des autres filtres", () => {
    const out = applyFilters(list, withFilters({ activity: "hiking", diffUp: { min: 500, max: null } }), GRADE_ORDER);
    expect(ids(out.shown)).toEqual([3]);
    // Parmi les marches (3, 4, 5), 4 et 5 n'ont pas de dénivelé.
    expect(out.missing.diffUp).toBe(2);
    expect(out.missing.activity).toBeUndefined();
  });

  it("un filtre posé sur une échelle sans bornes ne retient rien d'autre que l'échelle", () => {
    const out = applyFilters(list, withFilters({ scale: "T (CAS)" }), GRADE_ORDER);
    expect(ids(out.shown)).toEqual([3, 5]);
  });
});
