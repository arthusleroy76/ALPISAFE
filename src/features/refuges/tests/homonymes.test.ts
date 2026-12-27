import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { placeLabels } from "@/features/refuges/logique/catalogue/homonymes";
import { readPoints } from "@/features/refuges/logique/catalogue/points";

// Refuges fictifs, sauf le dernier essai qui lit le vrai catalogue.
const point = (id: string, over: object = {}) => ({ id, name: "Cabane fictive", altitude: 2100, countries: ["FR"], massif: "Massif imaginaire", lat: 45.12345, lng: 6.98765, ...over });

describe("départager les refuges de même nom", () => {
  it("altitude, pays et massif suffisent : pas de coordonnées", () => {
    const labels = placeLabels([point("a"), point("b", { altitude: 3010 })]);
    expect(labels.get("a")).toBe("2\u202f100 m · FR · Massif imaginaire");
    expect(labels.get("b")).toBe("3\u202f010 m · FR · Massif imaginaire");
  });

  it("tout est pareil : les coordonnées s'ajoutent aux deux", () => {
    const labels = placeLabels([point("a", { altitude: null, massif: null }), point("b", { altitude: null, massif: null, lng: -0.5 })]);
    expect(labels.get("a")).toBe("FR · 45,123° N, 6,988° E");
    expect(labels.get("b")).toBe("FR · 45,123° N, 0,500° O");
  });

  it("rien n'est connu et le nom est seul : libellé vide", () => {
    expect(placeLabels([point("a", { altitude: null, massif: null, countries: [] })]).get("a")).toBe("");
  });

  it("vrai catalogue : aucun nom suivi de son lieu ne désigne deux refuges", () => {
    const points = readPoints(JSON.parse(readFileSync("public/data/refuges/points.json", "utf8")))!.filter((p) => p.name !== null);
    const labels = placeLabels(points);
    const full = points.map((p) => `${p.name} ${labels.get(p.id)}`);
    expect(full.filter((label, i) => full.indexOf(label) !== i)).toEqual([]);
  });
});
