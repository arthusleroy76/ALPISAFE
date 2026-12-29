import { describe, expect, it } from "vitest";
import { startAgain } from "@/features/carnet/logique/repartir";
import { writeGiven } from "@/features/carnet/logique/donner";
import { changedSinceDecision, decide, decisionPatch, postpone, cancelOuting, chosenOf } from "@/features/preparation-sorties/logique/parcours/decision-finale";
import { newDraft, withContent, withForecastRead, withOutcome, withTrack, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

const place: PrepPlace = { kind: "massif", name: "Écrins", where: "France", lat: 44.92, lng: 6.33, zoom: 10, source: "alpisafe", url: null };
const NOW = Date.parse("2027-02-01T10:00:00Z");
const dated = withWhen(newDraft(place, new Date(NOW), "s1"), { date: "2027-02-14" });
const reread = (outing: unknown) => readSavedOuting(JSON.parse(JSON.stringify(outing)))!;

describe("décision finale", () => {
  it("« maintenue » est notée avec sa date, sans toucher à l'état ni fermer de ligne", () => {
    const kept = decide(dated, "maintenue", NOW);
    expect(kept.status).toBe("preparation");
    expect(reread(kept).prep!.decision).toMatchObject({ choice: "maintenue", at: NOW, change: "", step: null });
    expect(chosenOf(kept)).toBe("maintenue");
    expect(buildReview(kept, new Date(NOW)).toCheck).toEqual(buildReview(dated, new Date(NOW)).toCheck);
    expect(buildReview(kept, new Date(NOW)).filled.map((line) => line.text).join(" ")).toContain("Je la maintiens");
    expect(changedSinceDecision(kept)).toBe(false);
  });

  it("« à adapter » garde ce qui change et l'étape à reprendre, bornés", () => {
    const adapt = decisionPatch(decide(dated, "a-adapter", NOW), { change: "x".repeat(900), step: "meteo" });
    const read = reread(adapt).prep!.decision!;
    expect([read.change.length, read.step]).toEqual([600, "meteo"]);
    expect(decide(adapt, "a-adapter", NOW + 1).prep!.decision!.change).toHaveLength(600);
    expect(decide(adapt, "maintenue", NOW + 1).prep!.decision!.change).toHaveLength(600);
  });

  it("lecture défensive : une décision abîmée est écartée", () => {
    for (const decision of [{ choice: "feu vert", at: NOW }, { choice: "maintenue" }, "maintenue", null]) {
      expect(reread({ ...dated, prep: { ...dated.prep, decision } }).prep).not.toHaveProperty("decision");
    }
    expect(reread(dated).prep).not.toHaveProperty("decision");
  });

  it("dit que la sortie a changé depuis le choix, sans effacer", () => {
    const kept = decide(dated, "maintenue", NOW);
    const changes = [
      withWhen(kept, { date: "2027-02-15" }),
      withTrack(kept, { fileName: "a.gpx", demo: false, text: "<gpx/>" }, place),
      { ...kept, prep: { ...kept.prep!, place: { ...place, lat: 45 } } },
      withForecastRead(kept, NOW + 5, "2027-02-14"),
      { ...kept, prep: { ...kept.prep!, bulletins: { slf: { readAt: 1 } } as never } },
      withContent(kept, "organisation", { details: { participants: ["Une"] } }),
      withContent(kept, "organisation", { timing: { start: "06:00" } }),
      withContent(kept, "organisation", { details: { days: "2" } }),
    ];
    for (const changed of changes) {
      expect(changedSinceDecision(changed)).toBe(true);
      expect(changed.prep!.decision!.choice).toBe("maintenue");
    }
    expect(changedSinceDecision({ ...kept, title: "Autre titre" })).toBe(false);
    expect(buildReview(changes[0], new Date(NOW)).filled.map((line) => line.text).join(" ")).toContain("Décision prise avant ce changement");
  });

  it("reporter et annuler passent par l'état de la sortie et retirent le choix précédent", () => {
    const kept = decide(dated, "maintenue", NOW);
    const later = postpone(kept, "");
    expect([later.status, later.details.date, later.prep!.decision, chosenOf(later)]).toEqual(["reportee", "", undefined, "reportee"]);
    const moved = postpone(kept, "2027-03-01");
    expect([moved.status, moved.details.date, moved.prep!.decision]).toEqual(["preparation", "2027-03-01", undefined]);
    const gone = cancelOuting(kept);
    expect([gone.status, gone.details.date, gone.prep!.decision]).toEqual(["annulee", "2027-02-14", undefined]);
    // « Je la maintiens » après un report reprend la sortie.
    expect(decide(later, "maintenue", NOW).status).toBe("preparation");
  });

  it("reportée ou annulée depuis « Repli » : « Je la maintiens » ne s'affiche plus", () => {
    const kept = decide(dated, "maintenue", NOW);
    for (const [outcome, date] of [["no-date", ""], ["new-date", "2027-03-01"], ["cancel", ""]] as const) {
      const left = withOutcome(kept, outcome, date);
      expect(left.prep!.decision).toBeUndefined();
      expect(buildReview(left, new Date(NOW)).filled.map((line) => line.text).join(" ")).not.toContain("Je la maintiens");
    }
    // Le carnet ne passe que par l'état : la feuille ne le redit pas non plus.
    expect(buildReview({ ...kept, status: "reportee" }, new Date(NOW)).filled.map((line) => line.text).join(" ")).not.toContain("Je la maintiens");
  });

  it("« ce que je change » n'est effacé par aucun autre choix", () => {
    const adapt = decisionPatch(decide(dated, "a-adapter", NOW), { change: "Note fictive" });
    for (const next of [decide(adapt, "maintenue", NOW + 1), postpone(adapt, ""), postpone(adapt, "2027-03-01"), cancelOuting(adapt), withOutcome(adapt, "cancel")]) {
      expect(reread(next).prep!.decision!.change).toBe("Note fictive");
      expect(buildReview(next, new Date(NOW)).filled.map((line) => line.text).join(" ")).toContain("Note fictive");
    }
    expect(chosenOf(postpone(adapt, "2027-03-01"))).toBeNull();
    expect(decide(decide(adapt, "maintenue", NOW + 1), "a-adapter", NOW + 2).prep!.decision!.change).toBe("Note fictive");
    expect(decisionPatch(decide(adapt, "maintenue", NOW + 1), { change: "" }).prep!.decision!.change).toBe("");
  });

  it("ne part ni dans un fichier donné ni dans une nouvelle préparation, et survit à la fusion", () => {
    const adapt = decisionPatch(decide(dated, "a-adapter", NOW), { change: "Note de changement fictive" });
    expect(writeGiven(adapt, "n", new Date()).text).not.toContain("Note de changement fictive");
    expect(startAgain(adapt, "n", new Date()).prep).not.toHaveProperty("decision");
    const merged = mergeOutings(dated, { ...dated, title: "Ici" }, adapt, "2027-02-02T00:00:00.000Z");
    expect(merged.prep!.decision!.choice).toBe("a-adapter");
    expect(mergeOutings(adapt, postpone(adapt, ""), adapt, "2027-02-02T00:00:00.000Z").prep!.decision!.choice).toBeNull();
  });
});
