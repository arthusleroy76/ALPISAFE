import { describe, expect, it } from "vitest";
import { toolPages } from "@/ui/layout/outils";

describe("toolPages", () => {
  it("donne les quatre outils quand tout est branché", () => {
    expect(toolPages({ weather: true, refuges: true })).toHaveLength(4);
  });
  it("retire la météo quand elle est éteinte", () => {
    const paths = toolPages({ weather: false, refuges: true }).map((outil) => outil.path);
    expect(paths).not.toContain("/fr/outils/meteo-montagne");
    expect(paths).toHaveLength(3);
  });
  it("retire les refuges quand ils sont éteints", () => {
    const paths = toolPages({ weather: true, refuges: false }).map((outil) => outil.path);
    expect(paths).not.toContain("/fr/outils/refuges");
    expect(paths).toHaveLength(3);
  });
  it("ajoute les débits et le gel seulement quand on le dit", () => {
    expect(toolPages({ weather: true, refuges: true }).map((outil) => outil.path)).not.toContain("/fr/outils/debits-et-glace");
    const paths = toolPages({ weather: true, refuges: true, conditions: true }).map((outil) => outil.path);
    expect(paths).toContain("/fr/outils/debits-et-glace");
    expect(paths).toHaveLength(5);
    expect(toolPages({ weather: true, refuges: true, conditions: false })).toHaveLength(4);
  });
  it("chaque outil a un chemin sous /fr/outils/", () => {
    for (const outil of toolPages({ weather: true, refuges: true })) {
      expect(outil.path.startsWith("/fr/outils/")).toBe(true);
    }
  });
});
