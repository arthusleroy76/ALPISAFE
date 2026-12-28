import { describe, expect, it } from "vitest";
import { pointFromHash, readDraft, readObservation, resumeDraft, startedElsewhere, toDraft } from "@/features/communaute/donnees/carnet";
import { input, local, observation } from "./exemple";

describe("observation relue", () => {
  it("relit ce qui a été gardé, photos comprises", () => {
    const kept = observation({ photos: [new Blob(["x"], { type: "image/jpeg" })] });
    expect(readObservation(kept)).toEqual(kept);
  });

  it.each([null, "texte", {}, { id: "a" }, { ...observation(), point: null }, { ...observation(), observedAt: "hier" }])("écarte %j", (stored) => {
    expect(readObservation(stored)).toBeNull();
  });
});

describe("brouillon", () => {
  const draft = { screen: 2, startedAt: local(27, 10, 28), timing: "now" as const, input: input({ point: { lat: 45.923456, lng: 6.870444 }, altitudeM: 2338, observedAt: local(27, 10, 28) }), reliefM: 2338, photos: [] };

  it("ne garde jamais la valeur précise", () => {
    const kept = toDraft(draft);
    expect(kept.input.point).toEqual({ lat: 45.923, lng: 6.87 });
    expect(kept.input.altitudeM).toBe(2350);
    expect(kept.input.observedAt).toBe(local(27, 10, 15));
    expect(kept.reliefM).toBe(2350);
  });

  it("se reprend tel quel", () => {
    expect(readDraft(toDraft(draft))).toEqual(toDraft(draft));
    expect(readDraft(undefined)).toBeNull();
  });

  it.each([99, 5, -1, 1.5])("écarte un brouillon à l'écran %s", (screen) => {
    expect(readDraft({ ...toDraft(draft), screen })).toBeNull();
  });

  it("garde l'heure de début au quart d'heure", () => {
    expect(toDraft(draft).startedAt).toBe(local(27, 10, 15));
  });

  it.each(["now", "earlier"] as const)("repris un autre jour, « %s » devient « autre date »", (timing) => {
    expect(resumeDraft({ ...draft, timing }, Date.parse(local(28))).timing).toBe("other");
    expect(resumeDraft({ ...draft, timing }, Date.parse(local(27, 23, 0))).timing).toBe(timing);
  });

  it("n'applique pas un point reçu à un brouillon commencé ailleurs", () => {
    const kept = toDraft(draft);
    expect(startedElsewhere(kept, { lat: 45.93, lng: 6.87 })).toBe(true);
    expect(startedElsewhere(kept, { lat: 45.923, lng: 6.87 })).toBe(false);
    expect(startedElsewhere({ ...kept, input: input({ point: null }) }, { lat: 45.93, lng: 6.87 })).toBe(false);
  });
});

describe("point reçu par le fragment", () => {
  it("lit latitude et longitude, arrondies", () => {
    expect(pointFromHash("#45.923456,6.870444")).toEqual({ lat: 45.923, lng: 6.87 });
  });

  it.each(["", "#", "#45.9", "#95,6", "#45,200", "#a,b", "#45.9,6.8,12"])("refuse %j", (hash) => {
    expect(pointFromHash(hash)).toBeNull();
  });
});
