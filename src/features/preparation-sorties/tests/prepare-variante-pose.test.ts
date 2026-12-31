import { describe, expect, it, vi } from "vitest";
import { poseVariant } from "@/features/preparation-sorties/composants/parcours/VariantRoute";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { variantTexts } from "@/shared/i18n/fr-variante";

vi.mock("@/features/carte/relief/terrain-sampler", () => ({ elevateLines: async () => ({ status: "failed" }) }));

const details = { source: "c2c", id: "1", name: "Combe fictive", pageUrl: "https://example.org", activities: [], grades: [], licence: { name: "CC BY-SA", url: "https://example.org" }, attribution: "Fixture fictive", modified: null, segments: [[{ lat: 45, lon: 6 }, { lat: 45.01, lon: 6 }]] } as unknown as Parameters<typeof poseVariant>[0];
const outing = (text: string) => ({ id: "s1", main: { fileName: "a.gpx", text, demo: false }, variant: null }) as unknown as SavedOuting;

async function pose(now: SavedOuting) {
  const update = vi.fn();
  const result = await poseVariant(details, { asked: outing("trace du clic"), current: () => now, wanted: () => true, update, main: [] });
  return { result, update };
}

describe("itinéraire en ligne posé en variante", () => {
  it("se pose à côté de la trace du clic", async () => {
    const { result, update } = await pose(outing("trace du clic"));
    expect(result.name).toBe("Combe fictive");
    expect(update).toHaveBeenCalledOnce();
  });

  it("ne se pose pas quand la trace a été remplacée pendant que l'itinéraire arrivait", async () => {
    const { result, update } = await pose(outing("une autre trace"));
    expect(result).toEqual({ said: variantTexts.changed, name: null });
    expect(update).not.toHaveBeenCalled();
  });
});
