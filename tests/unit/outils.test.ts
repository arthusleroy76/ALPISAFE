import { describe, expect, it } from "vitest";
import { toolPages } from "@/domain/outils";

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
  it("chaque outil a un chemin sous /fr/outils/", () => {
    for (const outil of toolPages({ weather: true, refuges: true })) {
      expect(outil.path.startsWith("/fr/outils/")).toBe(true);
    }
  });
});
