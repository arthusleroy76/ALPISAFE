import { describe, expect, it } from "vitest";
import { clampPanelWidth, MAP_MIN_WIDTH, PANEL_MIN_WIDTH, panelSizeScript, PANEL_SIZE_KEY, parsePanelSize } from "@/features/carte/logique/panel-size";

describe("taille du panneau choisie par la personne", () => {
  it("garde le panneau et la carte utilisables", () => {
    expect(clampPanelWidth(100, 1280)).toBe(PANEL_MIN_WIDTH);
    expect(clampPanelWidth(2000, 1280)).toBe(1280 - MAP_MIN_WIDTH);
    expect(clampPanelWidth(700.4, 1280)).toBe(700);
  });
  it("ne lit que des nombres positifs ; le reste vaut « taille par défaut »", () => {
    expect(parsePanelSize('{"w":500,"h":300}')).toEqual({ w: 500, h: 300 });
    for (const raw of [null, "", "non", "null", '{"w":"500","h":-1}', '{"w":1e999}']) expect(parsePanelSize(raw)).toEqual({});
  });
  it("le script d'avant affichage pose les mêmes variables, sans lever d'erreur sur une valeur abîmée", () => {
    const run = (stored: string | null) => {
      const set: Record<string, string> = {};
      new Function("localStorage", "document", panelSizeScript)(
        { getItem: (key: string) => (key === PANEL_SIZE_KEY ? stored : null) },
        { documentElement: { style: { setProperty: (name: string, value: string) => void (set[name] = value) } } },
      );
      return set;
    };
    expect(run('{"w":500,"h":300}')).toEqual({ "--panel-user": "500px", "--sheet-user": "300px" });
    expect(run('{"w":"x"}')).toEqual({});
    expect(run("{{")).toEqual({});
    expect(run(null)).toEqual({});
  });
});
