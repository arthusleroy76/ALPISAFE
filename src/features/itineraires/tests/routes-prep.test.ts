import { describe, expect, it } from "vitest";
import { parseC2cRoute } from "@/features/itineraires/logique/c2c";

const line = JSON.stringify({ type: "LineString", coordinates: [[768111, 5767000], [768211, 5767100]] });
const route = {
  document_id: 9, activities: ["skitouring"], geometry: { geom_detail: line },
  locales: [{ lang: "it", title: "Itinéraire inventé", summary: "Résumé **court**", description: "## Montée\nPar la combe", remarks: "Remarque", gear: "Crampons", slope: "35° sur 100 m" }],
  durations: ["2"], height_diff_down: 1200, elevation_min: 1500, height_diff_difficulties: 400, route_types: ["loop", "inconnu"], glacier_gear: "crampons_req", lift_access: true,
};

describe("fiche camptocamp : ce qui sert à préparer", () => {
  it("garde les textes sans balisage, leur langue et les chiffres", () => {
    expect(parseC2cRoute(route, null)?.prep).toEqual({
      textLang: "it", summary: "Résumé court",
      texts: [{ key: "description", text: "Montée\nPar la combe" }, { key: "remarks", text: "Remarque" }, { key: "gear", text: "Crampons" }, { key: "slope", text: "35° sur 100 m" }],
      durations: ["2"], heightDiffDown: 1200, elevationMin: 1500, heightDiffDifficulties: 400, routeTypes: ["loop"], glacierGear: "crampons_req", liftAccess: true,
    });
  });

  it("ce qui manque reste vide ou null, jamais zéro", () => {
    expect(parseC2cRoute({ document_id: 9, locales: [{ lang: "fr", title: "Nu" }] }, null)?.prep).toEqual({
      textLang: "fr", summary: null, texts: [], durations: [], heightDiffDown: null, elevationMin: null, heightDiffDifficulties: null, routeTypes: [], glacierGear: null, liftAccess: null,
    });
  });
});

describe("dénivelés à zéro", () => {
  it("camptocamp laisse 0 dans un champ non rempli : dit non renseigné, pas zéro", () => {
    expect(parseC2cRoute({ ...route, height_diff_down: 0, height_diff_difficulties: 0 }, null)?.prep).toMatchObject({ heightDiffDown: null, heightDiffDifficulties: null });
  });
});
