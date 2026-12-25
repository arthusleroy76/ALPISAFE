import { describe, expect, it } from "vitest";
import { tileHealthReducer, initialTileHealth, isInIgnCoverage, resolveBasemap } from "@/features/carte/logique/basemap";

const inside: Array<[string, number, number]> = [
  ["Chamonix", 6.8694, 45.9237], ["Annecy", 6.129, 45.899], ["Grenoble", 5.724, 45.188], ["Briançon", 6.643, 44.898],
  ["Bourg-Saint-Maurice", 6.769, 45.618], ["La Bérarde", 6.292, 44.932], ["Saint-Martin-Vésubie", 7.255, 44.069], ["Nice", 7.262, 43.71], ["Ajaccio", 8.738, 41.927],
];
const outside: Array<[string, number, number]> = [
  ["Zermatt", 7.749, 46.02], ["Genève", 6.143, 46.204], ["Martigny", 7.072, 46.102], ["Courmayeur", 6.972, 45.797],
  ["Aoste", 7.32, 45.737], ["Turin", 7.686, 45.07], ["Crissolo (Monviso)", 7.155, 44.699], ["Cuneo", 7.55, 44.39],
  ["Cortina", 12.136, 46.537], ["Innsbruck", 11.4, 47.267], ["Ljubljana", 14.506, 46.056],
];

describe("isInIgnCoverage", () => {
  it.each(inside)("couvre %s", (_n, lon, lat) => expect(isInIgnCoverage(lon, lat)).toBe(true));
  it.each(outside)("ne couvre pas %s", (_n, lon, lat) => expect(isInIgnCoverage(lon, lat)).toBe(false));
});

describe("resolveBasemap", () => {
  const chamonix = { lng: 6.8694, lat: 45.9237 };
  const zermatt = { lng: 7.749, lat: 46.02 };
  it("affiche l'IGN quand il est choisi, configuré et couvre la zone", () => {
    expect(resolveBasemap({ preference: "ign", center: chamonix, ignStatus: "ok" })).toEqual({ active: "ign", reason: null });
  });
  it("replie sur Topo Alpes hors couverture", () => {
    expect(resolveBasemap({ preference: "ign", center: zermatt, ignStatus: "ok" })).toEqual({ active: "topo-alpes", reason: "outside-coverage" });
  });
  it("replie si le service IGN ne répond pas ou n'est pas configuré", () => {
    expect(resolveBasemap({ preference: "ign", center: chamonix, ignStatus: "unavailable" })).toEqual({ active: "topo-alpes", reason: "unavailable" });
    expect(resolveBasemap({ preference: "ign", center: chamonix, ignStatus: "disabled" })).toEqual({ active: "topo-alpes", reason: "disabled" });
  });
  it("respecte le choix Topo Alpes partout, sans message de repli", () => {
    expect(resolveBasemap({ preference: "topo-alpes", center: chamonix, ignStatus: "ok" })).toEqual({ active: "topo-alpes", reason: null });
  });
});

describe("tileHealthReducer", () => {
  const fail = (n: number, start = initialTileHealth(true)) =>
    Array.from({ length: n }).reduce<ReturnType<typeof initialTileHealth>>((s) => tileHealthReducer(s, "tile-error"), start);
  it("tolère quelques erreurs isolées", () => {
    expect(fail(3).status).toBe("ok");
    expect(tileHealthReducer(fail(3), "tile-ok").consecutiveErrors).toBe(0);
  });
  it("déclare le service indisponible après quatre erreurs sans réussite", () => {
    expect(fail(4).status).toBe("unavailable");
  });
  it("reste indisponible malgré une tuile arrivée en retard, pour ne pas clignoter", () => {
    expect(tileHealthReducer(fail(4), "tile-ok")).toEqual(fail(4));
  });
  it("permet de réessayer", () => {
    expect(tileHealthReducer(fail(4), "retry")).toEqual(initialTileHealth(true));
  });
  it("reste désactivé quand l'IGN n'est pas configuré", () => {
    expect(tileHealthReducer(initialTileHealth(false), "retry").status).toBe("disabled");
    expect(tileHealthReducer(initialTileHealth(false), "tile-ok").status).toBe("disabled");
  });
});
