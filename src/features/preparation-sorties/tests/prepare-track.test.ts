import { describe, expect, it } from "vitest";
import { confirmStep, newDraft, openInPrep, withPlace, withTrack, withoutTrack } from "@/features/preparation-sorties/logique/parcours/draft";
import { PREP_STEPS, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";

const ecrins: PrepPlace = { kind: "itineraire", name: "Col Fictif", where: "", lat: 45.1, lng: 6.2, zoom: 12, source: "c2c", url: null };
const vanoise: PrepPlace = { ...ecrins, kind: "massif", name: "Vanoise", source: "alpisafe", lat: 45.38, lng: 6.83 };
const main = { fileName: "f.gpx", text: `<gpx version="1.1"><trk><trkseg><trkpt lat="45.1" lon="6.2"/><trkpt lat="45.2" lon="6.3"/></trkseg></trk></gpx>`, demo: false };
const draft = () => newDraft(vanoise, new Date("2026-12-23T10:00:00Z"), "s1");
const now = new Date("2026-12-23T10:00:00Z");

describe("joindre et retirer une trace", () => {
  it("pose la trace, le lieu et sa base, et oublie ce qui tenait à l'ancienne", () => {
    const before = {
      ...draft(),
      variant: { fileName: "v.gpx", text: main.text },
      tooFar: 2,
      checkpoints: [{ id: "c1", index: 1, name: "Col", origin: "ajout" as const }],
      nights: ["c1"],
      planB: { checkpoint: "c1", limit: "11:00", note: "Redescendre" },
    };
    const next = withTrack(before, main, ecrins);
    expect(next.main).toEqual(main);
    expect(next.prep?.place).toEqual(ecrins);
    expect(next.prep?.basis.lieu).toMatchObject({ placeName: "Col Fictif" });
    expect([next.variant, next.tooFar, next.checkpoints, next.nights, next.dayStarts]).toEqual([null, 0, [], [], []]);
    expect(next.planB).toEqual({ checkpoint: "", limit: "11:00", note: "Redescendre" });
    expect(prepStates(next).lieu.state).toBe("renseignee");
  });

  it("passe « à revoir » quand le lieu change, sans retirer la trace", () => {
    const moved = withPlace(withTrack(draft(), main, ecrins), vanoise);
    expect(moved.main).toEqual(main);
    expect(prepStates(moved).lieu).toMatchObject({ state: "a-revoir", reasons: ["Trace importée pour Col Fictif. Ton lieu est maintenant Vanoise."] });
    expect(buildReview(moved, now).toCheck).toContainEqual(expect.objectContaining({ step: "lieu", action: "Revoir", text: "Trace importée pour Col Fictif. Ton lieu est maintenant Vanoise." }));
  });

  it("« Garder la trace » la rattache au nouveau lieu", () => {
    const kept = confirmStep(withPlace(withTrack(draft(), main, ecrins), vanoise), "lieu");
    expect(prepStates(kept).lieu.state).toBe("renseignee");
    expect(kept.main).toEqual(main);
  });

  it("retire la trace et la raison avec elle", () => {
    const bare = withoutTrack(withPlace(withTrack(draft(), main, ecrins), vanoise));
    expect([bare.main, bare.prep?.basis.lieu]).toEqual([null, undefined]);
    expect(prepStates(bare).lieu.reasons).toEqual([]);
  });

  it("une sortie d'avant, ouverte dans le parcours, tient sa trace pour son lieu", () => {
    const older = openInPrep({ ...draft(), prep: null, main });
    expect(older.prep?.basis.lieu).toMatchObject({ placeName: older.prep?.place?.name });
    expect(prepStates(withPlace(older, ecrins)).lieu.reasons).toEqual([]);
    expect(prepStates(withPlace(older, { ...ecrins, lat: 45.9 })).lieu.state).toBe("a-revoir");
  });
});

describe("titres des étapes", () => {
  it("suit la conception", () => {
    const written = Object.fromEntries(PREP_STEPS.map((step) => [step.id, [step.title, step.phrase]]));
    expect(written.conditions).toEqual(["Que sait-on des conditions ?", "Ce que dit le bulletin, ce qui a été vu sur place, et ce que tu en penses."]);
    expect(written.organisation).toEqual(["Comment s’organise la sortie ?", "De la veille au départ, avec qui tu pars et ce que tu emportes."]);
    expect(written.repli).toEqual(["Qu’est-ce qui ferait changer le plan ?", "Décide-le maintenant, au calme. Sur place, tu n’auras plus qu’à l’appliquer."]);
  });
});
