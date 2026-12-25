import { describe, expect, it } from "vitest";
import { MASSIFS } from "@/features/massifs/massifs";
import { SLOPE_CLASSES, SLOPES_MIN_ZOOM, slopesNotice } from "@/features/carte/logique/slopes";

// Légende publiée par l'IGN et couleurs relevées dans les tuiles le 30/11/2026.
describe("classes de la carte des pentes", () => {
  it("reprend les quatre classes publiées, sans trou entre elles", () => {
    expect(SLOPE_CLASSES.map((c) => [c.from, c.to])).toEqual([[30, 35], [35, 40], [40, 45], [45, null]]);
  });

  it("écrit chaque classe en degrés avec le nom de sa couleur : jamais la couleur seule", () => {
    expect(SLOPE_CLASSES.map((c) => `${c.label}, ${c.colour}`)).toEqual([
      "30 à 35°, jaune",
      "35 à 40°, orange",
      "40 à 45°, rouge",
      "plus de 45°, mauve",
    ]);
  });
});

describe("slopesNotice", () => {
  const ecrins = { lng: 6.33, lat: 44.92 };
  const valais = { lng: 7.72, lat: 45.99 };
  const shown = { on: true, center: ecrins, zoom: 12, failed: false };

  it("ne dit rien quand la couche est éteinte", () => {
    expect(slopesNotice({ ...shown, on: false, center: valais, zoom: 5, failed: true })).toBeNull();
  });

  it("ne dit rien quand les pentes peuvent s'afficher", () => {
    expect(slopesNotice(shown)).toBeNull();
    expect(slopesNotice({ ...shown, zoom: SLOPES_MIN_ZOOM })).toBeNull();
  });

  it("prévient hors de France, sans demander de zoomer : aucun zoom n'y ferait apparaître les pentes", () => {
    expect(slopesNotice({ ...shown, center: valais })).toBe("outside-coverage");
    expect(slopesNotice({ ...shown, center: valais, zoom: 10.4, failed: true })).toBe("outside-coverage");
  });

  it("dit de zoomer quand la vue, en France, est trop large", () => {
    expect(slopesNotice({ ...shown, zoom: SLOPES_MIN_ZOOM - 0.1 })).toBe("zoom");
  });

  it("prévient quand des images des pentes n'ont pas chargé", () => {
    expect(slopesNotice({ ...shown, failed: true })).toBe("incomplete");
  });

  it("montre les pentes dès la vue d'un massif français de l'onglet Lieux", () => {
    for (const massif of MASSIFS.filter((m) => m.countries.startsWith("France"))) {
      expect(massif.zoom, massif.name).toBeGreaterThanOrEqual(SLOPES_MIN_ZOOM);
    }
  });
});
