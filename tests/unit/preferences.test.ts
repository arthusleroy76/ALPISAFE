import { describe, expect, it } from "vitest";
import { DEFAULT_PREFERENCES, parsePreferences, stepTheme } from "@/lib/preferences";
import { DEFAULT_LAYERS } from "@/map/layers";

describe("parsePreferences", () => {
  it("revient aux valeurs par défaut sans stockage ou avec un contenu illisible", () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences("{pas du json")).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('"texte"')).toEqual(DEFAULT_PREFERENCES);
  });
  it("garde les choix valides et ignore le reste", () => {
    const prefs = parsePreferences(JSON.stringify({ basemap: "ign", mode: "3d", layers: { peaks: false, inconnue: true, huts: "oui" }, gpx: "secret" }));
    expect(prefs).toEqual({ basemap: "ign", mode: "3d", layers: { ...DEFAULT_LAYERS, peaks: false }, float: null });
  });
  it("mémorise la fenêtre de carte, sans rien croire d'une valeur douteuse", () => {
    expect(parsePreferences(JSON.stringify({ float: { x: 10, y: 80, w: 300, h: 240 } })).float).toEqual({ x: 10, y: 80, w: 300, h: 240 });
    expect(parsePreferences(JSON.stringify({ float: { x: "10", y: 80, w: 300, h: 240 } })).float).toBeNull();
  });
  it("laisse les pentes éteintes tant qu'on ne les demande pas, puis s'en souvient", () => {
    expect(DEFAULT_PREFERENCES.layers.slopes).toBe(false);
    expect(parsePreferences(JSON.stringify({ layers: { slopes: true } })).layers.slopes).toBe(true);
    expect(parsePreferences(JSON.stringify({ layers: { slopes: "oui" } })).layers.slopes).toBe(false);
  });
});

describe("stepTheme", () => {
  it("alterne automatique, clair et sombre", () => {
    expect([stepTheme("auto"), stepTheme("light"), stepTheme("dark")]).toEqual(["light", "dark", "auto"]);
  });
});
