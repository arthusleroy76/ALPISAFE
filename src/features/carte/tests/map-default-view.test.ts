import { describe, expect, it } from "vitest";
import { ALPS_VIEW, CARTE_VIEW } from "@/features/massifs/massifs";

describe("vue d'arrivée de la carte", () => {
  it("tombe sur les Alpes françaises du Nord, là où un bulletin d'avalanche est branché", () => {
    const [lng, lat] = CARTE_VIEW.center;
    expect(lat).toBeGreaterThan(44.8);
    expect(lat).toBeLessThan(46);
    expect(lng).toBeGreaterThan(5.5);
    expect(lng).toBeLessThan(7.5);
    expect(CARTE_VIEW.zoom).toBeGreaterThanOrEqual(7);
  });

  it("garde la vue de toutes les Alpes pour le bouton qui la demande", () => {
    expect(ALPS_VIEW.zoom).toBeLessThan(CARTE_VIEW.zoom);
  });
});
