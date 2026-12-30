import { describe, expect, it } from "vitest";
import { GRADE_FIELDS, type RouteSummary } from "@/features/itineraires/logique/c2c";
import { applyFilters, compareGrades, filterOptions, NO_FILTERS, type RouteFilters } from "@/features/itineraires/logique/filters";
import { GRADE_ORDER, SCALES } from "@/features/itineraires/logique/scale-order";

const GLOBAL = "cotation globale";
const PARK = "niveau de randonnée selon le parc";
const FERRATA = "via_ferrata_scale (OpenStreetMap)";
const route = (id: number, scale: string, value: string): RouteSummary => ({
  source: "c2c", id, name: `r${id}`, activities: ["hiking"], grades: [{ scale, value }], heightDiffUp: null, elevationMax: null,
  hasGeometry: true, bbox: null, at: null,
});
const shown = (routes: RouteSummary[], over: Partial<RouteFilters>) => applyFilters(routes, { ...NO_FILTERS, ...over }, GRADE_ORDER);
const ids = (list: RouteSummary[]) => list.map((r) => r.id);
const sorted = (scale: string, values: string[]) => [...values].sort((a, b) => GRADE_ORDER.compare(scale, a, b));

describe("ordre des degrés dans Préparer", () => {
  it("range ED4 au-dessus de PD et de TD", () => {
    const routes = [route(1, GLOBAL, "PD"), route(2, GLOBAL, "ED4"), route(3, GLOBAL, "TD"), route(4, GLOBAL, "F")];
    expect(ids(shown(routes, { scale: GLOBAL, gradeTo: "PD" }).shown)).toEqual([1, 4]);
    expect(ids(shown(routes, { scale: GLOBAL, gradeFrom: "TD" }).shown)).toEqual([2, 3]);
  });
  it("place F+ entre F et PD-", () => {
    expect(sorted(GLOBAL, ["PD-", "F+", "F"])).toEqual(["F", "F+", "PD-"]);
  });
  it("ordonne les niveaux du parc du plus facile au plus difficile", () => {
    expect(sorted(PARK, ["Difficile", "Moyen", "Très facile", "Facile"])).toEqual(["Très facile", "Facile", "Moyen", "Difficile"]);
    expect(ids(shown([route(1, PARK, "Difficile"), route(2, PARK, "Facile")], { scale: PARK, gradeTo: "Facile" }).shown)).toEqual([2]);
  });
  it("ne donne aucun rang à une valeur hors de l'échelle : elle compte comme non cotée", () => {
    const routes = [route(1, FERRATA, "K2"), route(2, FERRATA, "2"), route(3, GLOBAL, "ABO")];
    expect(GRADE_ORDER.ranked(FERRATA, "K2")).toBe(false);
    expect(GRADE_ORDER.ranked(GLOBAL, "ABO")).toBe(false);
    const result = shown(routes.slice(0, 2), { scale: FERRATA, gradeFrom: "0" });
    expect(ids(result.shown)).toEqual([2]);
    expect(result.missing.grade).toBe(1);
    expect(filterOptions(routes, GRADE_ORDER).scales).toEqual([{ scale: FERRATA, values: ["2"] }]);
  });
  it("lit les deux signes moins de la via ferrata", () => {
    expect(sorted(FERRATA, ["3+", "3", "3−", "2+"])).toEqual(["2+", "3−", "3", "3+"]);
    expect(GRADE_ORDER.ranked(FERRATA, "3-")).toBe(true);
  });
  it("a une entrée pour chaque échelle lue", () => {
    const extra = ["piste:difficulty (OpenStreetMap)", FERRATA, PARK];
    for (const scale of [...GRADE_FIELDS.map(([, name]) => name), ...extra]) expect(SCALES[scale]?.values.length, scale).toBeGreaterThan(0);
  });
  it("sépare les indications qui ne sont pas une difficulté", () => {
    const others = Object.keys(SCALES).filter((scale) => SCALES[scale].group === "other").sort();
    expect(others).toEqual(["engagement", "exposition, randonnée et VTT", "exposition, rocher", "exposition, ski", "risques objectifs", "équipement en place"]);
  });
  it("laisse l'ordre par défaut comme avant", () => {
    expect(compareGrades(GLOBAL, "ED4", "F")).toBeLessThan(0);
    const routes = [route(1, GLOBAL, "ED4"), route(2, GLOBAL, "TD")];
    expect(ids(applyFilters(routes, { ...NO_FILTERS, scale: GLOBAL, gradeTo: "PD" }).shown)).toEqual([1]);
  });
});
