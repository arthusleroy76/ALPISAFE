import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { removePoint, setTurnaround, readDecisions, decisionId, withDecision } from "@/features/preparation-sorties/logique/parcours/decisions";
import { checkStep, confirmStep, newDraft, openInPrep, withContent, withDays, withTrack, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import { fileCheckpoints, horaireOf, returnHome, withFileCheckpoints } from "@/features/preparation-sorties/logique/parcours/horaire";
import { stepSignature, trackStamp, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { addCheckpoint } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { parseGpx } from "@/shared/gpx/parse";

const place: PrepPlace = { kind: "gpx", name: "Fixture", where: "", lat: 45, lng: 6, zoom: 12, source: "gpx", url: null };
const now = new Date(2026, 11, 29, 9, 0);
const gpx = readFileSync("tests/fixtures/montee-fictive.gpx", "utf8");
const { waypoints } = parseGpx(gpx);
const outing = (): SavedOuting => withContent(withTrack(newDraft(place, now, "s1"), { fileName: "f.gpx", text: gpx, demo: false }, place), "organisation", { timing: { start: "07:00" } });
function ready(source: SavedOuting) {
  const found = horaireOf(source);
  if (found.status !== "ok") throw new Error(found.status);
  return found;
}

describe("repères du fichier", () => {
  const take = (source: SavedOuting) => fileCheckpoints(source.checkpoints, ready(source).samples, waypoints);

  it("reprend ceux à moins de 200 m et compte les autres", () => {
    const { added, tooFar, near } = take(outing());
    expect(added.map((point) => point.name)).toEqual(["Col fictif"]);
    expect([near, tooFar]).toEqual([1, 1]);
    const taken = withFileCheckpoints(outing(), ready(outing()).samples, waypoints);
    expect(taken.checkpoints).toHaveLength(1);
    expect(taken.tooFar).toBe(1);
  });

  it("ne double ni n'écrase un point déjà posé, et ne touche à aucune décision", () => {
    const base = outing();
    const { samples } = ready(base);
    const taken = withFileCheckpoints(base, samples, waypoints);
    expect(withFileCheckpoints(taken, samples, waypoints).checkpoints).toEqual(taken.checkpoints);
    const { index } = taken.checkpoints[0];
    const own = { ...base, checkpoints: addCheckpoint([], samples, index, "Mon col") };
    const id = decisionId(trackStamp(gpx), index);
    const decided = withDecision(own, id, { name: "Mon col", index, track: trackStamp(gpx), km: 2 }, { watch: "Le vent" });
    const after = withFileCheckpoints(decided, samples, waypoints);
    expect(after.checkpoints.map((point) => point.name)).toEqual(["Mon col"]);
    expect(after.prep?.decisions).toEqual(decided.prep?.decisions);
  });
});

describe("nombre de jours", () => {
  const limited = () => withContent(withWhen(outing(), { date: "2027-01-05" }), "repli", { planB: { limit: "11:00" }, prep: { triggers: "Vent" } });
  const state = (source: SavedOuting) => prepStates(source).repli;

  it("met à revoir le repli, comme une date", () => {
    const changed = withDays(limited(), "3");
    expect(changed.details.days).toBe("3");
    expect(state(changed).state).toBe("a-revoir");
    expect(state(changed).reasons.join(" ")).toContain("nombre de jours");
    expect(state(confirmStep(changed, "repli")).state).not.toBe("a-revoir");
  });

  it("le voit aussi quand il est changé sur la carte", () => {
    const before = limited();
    expect(state({ ...before, details: { ...before.details, days: "2" } }).state).toBe("a-revoir");
    expect(state({ ...before, details: { ...before.details, days: "1" } }).state).not.toBe("a-revoir");
  });

  it("retire les coches de l'organisation et du repli, sans changer l'empreinte d'une sortie d'un jour", () => {
    const base = withContent(limited(), "organisation", { prep: { access: "Car" } });
    const checked = checkStep(checkStep(base, "organisation", 1), "repli", 1);
    expect(Object.keys(checked.prep!.checked)).toEqual(["organisation", "repli"]);
    expect(withDays(checked, "1").prep?.checked).toEqual(checked.prep?.checked);
    for (const step of ["organisation", "repli"] as const) expect(prepStates(withDays(checked, "2"))[step].state).not.toBe("verifiee");
    for (const step of ["organisation", "repli"] as const) expect(stepSignature({ ...base, details: { ...base.details, days: "1" } }, step)).toBe(stepSignature(base, step));
  });

  it("dit qu'un nombre illisible ne découpe rien, sans retour à la maison", () => {
    const wrong = withDays(outing(), "45");
    expect(wrong.details.days).toBe("45");
    expect(returnHome(ready(wrong), wrong)).toEqual({ walk: null, why: expect.stringContaining("Nombre de jours illisible") });
    const arrival = buildReview(wrong, now).filled.find((line) => line.id === "arrivee");
    expect(arrival?.text).toContain("Nombre de jours illisible");
  });
});

describe("demi-tour sur la carte, sortie jamais ouverte dans Préparer", () => {
  const bare = (): SavedOuting => {
    const { samples } = ready(outing());
    const index = samples.findIndex((sample) => sample.d >= 2000);
    return { ...outing(), prep: null, checkpoints: addCheckpoint([], samples, index, "Col"), planB: { checkpoint: "ajout-1", limit: "10:00", note: "" } };
  };

  it("laisse l'heure à l'ancien point et la retrouve en revenant", () => {
    const source = bare();
    const { rows } = ready(source);
    const moved = setTurnaround(source, "arrivee", rows);
    expect(moved.planB).toMatchObject({ checkpoint: "arrivee", limit: "" });
    expect(Object.values(readDecisions(moved.prep?.decisions))).toMatchObject([{ name: "Col", limit: "10:00" }]);
    expect(setTurnaround(moved, "ajout-1", rows).planB.limit).toBe("10:00");
  });

  it("s'ouvre ensuite dans Préparer avec le départ de la trace pour lieu", () => {
    const source = bare();
    const opened = openInPrep(setTurnaround(source, "arrivee", ready(source).rows));
    expect(opened.prep?.place).toMatchObject({ source: "gpx", lat: 45 });
    expect(Object.values(readDecisions(opened.prep?.decisions))).toHaveLength(1);
    expect(opened.prep?.visited).toEqual(["lieu"]);
    expect(openInPrep(opened)).toBe(opened);
  });

  it("n'écrit rien quand il n'y a aucune heure à garder", () => {
    const source = { ...bare(), planB: { checkpoint: "ajout-1", limit: "", note: "" } };
    expect(setTurnaround(source, "arrivee", ready(source).rows).prep).toBeNull();
    expect(removePoint(bare(), "ajout-1").prep).toBeNull();
  });
});
