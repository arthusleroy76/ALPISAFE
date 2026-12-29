import { describe, expect, it } from "vitest";
import { terrainSummary } from "@/features/preparation-sorties/logique/parcours/terrain-summary";
import type { TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";

const relief = (patch: Partial<TrackTerrain> = {}): TrackTerrain => ({
  track: "fictif", readAt: Date.now(),
  slopes: { status: "ok", stepM: 20, resolutionM: 13, unreadM: 0, total: 1, steepM: 200, portions: [{ fromM: 200, toM: 400, lowM: 2100, highM: 2200, maxSlope: 37, aspects: ["N"] }] },
  glaciers: { asked: ["ign"], failed: [], truncated: false, border: [], uncovered: [], uncoveredM: 0, uncoveredTotal: 0, crossed: [{ fromM: 500, toM: 900, name: "Glacier fictif", source: "ign", year: 2024 }], crossedTotal: 1 },
  bulletin: null, ...patch,
});

describe("résumé du terrain pour Relire, hors ligne et le papier", () => {
  it("dit la source et la limite du modèle de pente, sans lui inventer de date", () => {
    const summary = terrainSummary(relief(), "");
    expect(summary).toContain("Relief Mapterhorn, sans date publiée : un passage court et raide peut manquer.");
  });
  it("dit la source et l'année du contour de glacier traversé", () => {
    const summary = terrainSummary(relief(), "");
    expect(summary).toContain("Glacier fictif (IGN, BD TOPO®, fiche modifiée en 2024, année du relevé non publiée)");
  });
  it("sans année gardée, ne l'invente pas", () => {
    const summary = terrainSummary(relief({ glaciers: { ...relief().glaciers, crossed: [{ fromM: 500, toM: 900, name: "Glacier Suisse", source: "suisse", year: null }] } }), "");
    expect(summary).toContain("Glacier Suisse (GLAMOS, année du relevé inconnue, contour simplifié à 25 m)");
  });
});
