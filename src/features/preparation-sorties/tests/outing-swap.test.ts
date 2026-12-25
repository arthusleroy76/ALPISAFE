import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseGpx } from "@/shared/gpx/parse";
import { swapPlans } from "@/features/preparation-sorties/logique/sortie/swap";
import { EMPTY_PLAN_B } from "@/features/preparation-sorties/logique/sortie/turnaround";

const climb = parseGpx(readFileSync("tests/fixtures/montee-fictive.gpx", "utf8"));
const line = parseGpx(readFileSync("tests/fixtures/ligne-fictive.gpx", "utf8"));
const current = {
  checkpoints: [{ id: "ajout-1", index: 3, name: "Lac fictif", origin: "ajout" as const }],
  tooFar: 2,
  planB: { checkpoint: "ajout-1", limit: "11:00", note: "Retour par le même chemin" },
};

describe("échanger le plan principal et la variante", () => {
  it("donne à la nouvelle trace principale ses propres repères et garde ceux de l'ancienne de côté", () => {
    const { next, kept } = swapPlans(current, null, climb);
    expect(next.checkpoints.map((c) => c.name)).toEqual(["Col fictif"]);
    expect(next.tooFar).toBe(1);
    // La note vaut pour la sortie ; le point de demi-tour et son heure appartiennent à une trace.
    expect(next.planB).toEqual({ ...EMPTY_PLAN_B, note: "Retour par le même chemin" });
    expect(kept).toEqual({ checkpoints: current.checkpoints, tooFar: 2, turn: { checkpoint: "ajout-1", limit: "11:00" } });
  });
  it("rend à une trace ce qui avait été préparé pour elle", () => {
    const first = swapPlans(current, null, climb);
    const back = swapPlans(first.next, first.kept, climb);
    expect(back.next).toEqual(current);
    expect(back.kept.checkpoints.map((c) => c.name)).toEqual(["Col fictif"]);
  });
  it("écarte un point gardé qui ne tient pas sur la trace", () => {
    const stored = { checkpoints: [{ id: "ajout-1", index: 40, name: "Trop loin", origin: "ajout" as const }], tooFar: 0, turn: { checkpoint: "ajout-1", limit: "11:00" } };
    expect(swapPlans(current, stored, line).next.checkpoints).toEqual([]);
  });
});
