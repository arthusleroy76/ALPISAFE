import { describe, expect, it } from "vitest";
import { toSave } from "@/features/preparation-sorties/composants/atelier/useSaveOuting";
import { EMPTY_OUTING, stateOfSaved } from "@/features/preparation-sorties/composants/atelier/useOuting";
import { decisionId, withPlanB } from "@/features/preparation-sorties/logique/parcours/decisions";
import { EMPTY_PREP, trackStamp } from "@/features/preparation-sorties/logique/parcours/prep";
import type { RoadbookRow } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";

const text = "<gpx/>";
/** Chaque champ d'une sortie, rempli : un champ ajouté plus tard doit être ajouté ici (`Required`). */
const full: Required<SavedOuting> = {
  version: 1,
  id: "a",
  savedAt: "2027-01-01T10:00:00.000Z",
  editedAt: "2027-01-01T09:00:00.000Z",
  recordedAt: "2027-01-01T09:30:00.000Z",
  title: "Pointe fictive",
  status: "faite",
  done: { on: "2027-01-02", note: "Note fictive", report: { start: "07:00", remember: "Partir tôt." } },
  from: "source",
  main: { fileName: "f.gpx", text, demo: false },
  variant: { fileName: "v.gpx", text, demo: false, prep: { checkpoints: [], tooFar: 0, turn: { checkpoint: "", limit: "" } }, rating: { scale: "", grade: "", source: "", year: "" } },
  timing: { start: "07:00", pause: "10", pace: { flatKmH: "4", ascentMH: "300", descentMH: "500" } },
  checkpoints: [{ id: "c1", index: 0, name: "Col fictif", origin: "ajout" }],
  tooFar: 1,
  planB: { checkpoint: "c1", limit: "11:00", note: "Repli fictif" },
  rating: { activity: "ski", scale: "", grade: "PD", source: "Source fictive", year: "2026" },
  details: { area: "Vanoise", date: "2027-01-02", days: "1", participants: ["Lou"], checks: {} },
  checklist: [{ label: "Corde", done: true }],
  pack: [{ name: "Gourde", weight: null, count: 1 }],
  huts: [],
  nights: ["c1"],
  dayStarts: ["07:00"],
  prep: { ...EMPTY_PREP, access: "Car fictif", triggers: "Vent" },
};

describe("une sortie ouverte puis enregistrée sur la carte", () => {
  it("ne perd aucun champ", () => {
    const saved = readSavedOuting(full)!;
    expect(Object.keys(saved).sort()).toEqual(Object.keys(full).sort());
    const track = { fileName: "f.gpx", text, demo: false, gpx: { name: "Pointe" } } as unknown as LoadedTrack;
    const variant = { ...saved.variant!, gpx: track.gpx };
    const again = toSave(track, { ...EMPTY_OUTING, ...stateOfSaved(saved), variant }, saved.id, new Date(saved.savedAt));
    expect(again).toEqual(saved);
  });
});

const row = (key: string, index: number): RoadbookRow => ({ key, index, name: key, distanceM: index * 1000 }) as RoadbookRow;
const rows = [row("depart", 0), row("c1", 1), row("c2", 2)];

describe("heure limite et point de demi-tour sur la carte", () => {
  const held = { main: { text }, prep: { ...EMPTY_PREP }, planB: { checkpoint: "c1", limit: "11:00", note: "" } };

  it("changer de point laisse l'heure avec l'ancien", () => {
    const next = withPlanB(held, { ...held.planB, checkpoint: "c2" }, rows);
    expect(next.planB).toEqual({ checkpoint: "c2", limit: "", note: "" });
    expect((next.prep!.decisions as Record<string, { limit: string }>)[decisionId(trackStamp(text), 1)].limit).toBe("11:00");
  });
  it("changer l'heure ou la note ne touche pas aux décisions", () => {
    const next = withPlanB(held, { ...held.planB, limit: "12:00", note: "Retour" }, rows);
    expect(next.planB).toEqual({ checkpoint: "c1", limit: "12:00", note: "Retour" });
    expect(next.prep).toBe(held.prep);
  });
});
