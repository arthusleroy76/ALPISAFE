import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RoutesFilters } from "@/features/itineraires/composants/RoutesFilters";
import type { RouteSummary } from "@/features/itineraires/logique/c2c";
import { NO_FILTERS } from "@/features/itineraires/logique/filters";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";

const t = frRoutesRecherche.filters;

/** Les choix des deux bornes, tels que l'ancienne carte les écrit pour cette échelle. */
function bounds(scale: string, values: string[]): { from: string[]; to: string[] } {
  const routes = values.map((value, id): RouteSummary => ({
    source: "c2c", id, name: `r${id}`, activities: ["hiking"], grades: [{ scale, value }], heightDiffUp: null, elevationMax: null,
    hasGeometry: true, bbox: null, at: null,
  }));
  const html = renderToStaticMarkup(createElement(RoutesFilters, {
    routes, filters: { ...NO_FILTERS, scale }, result: { shown: routes, active: [], missing: {} }, open: true, onToggle: () => {}, onChange: () => {},
  }));
  const options = (label: string) => {
    const select = html.split(`<span>${label}</span><select>`)[1].split("</select>")[0];
    return [...select.matchAll(/<option value="([^"]+)"/g)].map((match) => match[1]);
  };
  return { from: options(t.gradeFrom), to: options(t.gradeTo) };
}

describe("bornes de cotation de l'ancienne carte", () => {
  it("range les degrés d'engagement élevé après les plus faciles", () => {
    const expected = ["F", "PD", "ED4"];
    expect(bounds("cotation globale", ["ED4", "PD", "F"])).toEqual({ from: expected, to: expected });
  });
  it("range les niveaux du parc du plus facile au plus difficile", () => {
    const expected = ["Très facile", "Facile", "Moyen", "Difficile"];
    expect(bounds("niveau de randonnée selon le parc", ["Difficile", "Moyen", "Facile", "Très facile"])).toEqual({ from: expected, to: expected });
  });
  it("ne propose pas une valeur hors de l'échelle", () => {
    expect(bounds("cotation globale", ["PD", "ABO"]).from).toEqual(["PD"]);
  });
});
