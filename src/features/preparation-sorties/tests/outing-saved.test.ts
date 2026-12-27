import { describe, expect, it } from "vitest";
import { describeRating, EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { EMPTY_PLAN_B } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { EMPTY_PREP } from "@/features/preparation-sorties/logique/parcours/prep";

const outing: SavedOuting = {
  version: 1,
  id: "sortie-1",
  savedAt: "2026-11-30T14:00:00.000Z",
  title: "Boucle fictive",
  status: "preparation",
  main: { fileName: "fictive.gpx", text: "<gpx/>", demo: false },
  variant: { fileName: "repli.gpx", text: "<gpx/>" },
  timing: { ...DEFAULT_TIMING, start: "07:00" },
  checkpoints: [{ id: "ajout-1", index: 3, name: "Lac", origin: "ajout" }],
  tooFar: 1,
  planB: { ...EMPTY_PLAN_B, note: "Repli" },
  rating: { activity: "randonnee", scale: "cas-rando", grade: "T3", source: "Topo fictif", year: "2024" },
  details: { area: "", date: "2026-12-05", days: "2", participants: ["Sam"], checks: { Sam: { dva: "declare", sonde: "non-fait" } } },
  checklist: [{ label: "Frontale", done: true }, { label: "Eau", done: false }],
  pack: [{ name: "Corde", weight: { grams: 3100, basis: "pese" }, count: 1 }, { name: "Gants", weight: null, count: 2 }],
  nights: ["ajout-1"],
  dayStarts: ["07:30", "06:45"],
  prep: null,
  done: null,
  huts: [{ id: 7, name: "Refuge <fictif>", kind: "refuge gardé", altitude: 2450, places: 40, state: null, link: "https://www.refuges.info/point/7/", keptOn: "2026-12-01" }],
};

describe("sortie enregistrée", () => {
  it("repose la question quand une sortie dite faite n'a pas de jour lisible", () => {
    for (const done of [null, undefined, { on: "hier", note: "" }]) expect(readSavedOuting({ ...outing, status: "faite", done })?.status).toBe("preparation");
    expect(readSavedOuting({ ...outing, status: "faite", done: { on: "2026-12-05", note: "" } })?.status).toBe("faite");
  });

  it("relit le jour fait et la note, et les tient pour vides sur les anciennes sorties", () => {
    const { done, ...older } = outing;
    expect(done).toBeNull();
    expect(readSavedOuting(older)?.done).toBeNull();
    expect(readSavedOuting({ ...outing, done: { on: "2026-12-05", note: "x".repeat(900) } })?.done).toEqual({ on: "2026-12-05", note: "x".repeat(600) });
    for (const bad of [4, "faite", { note: "sans jour" }, { on: "2026-02-30", note: "" }]) expect(readSavedOuting({ ...outing, done: bad })?.done).toBeNull();
  });

  it("se relit à l'identique après un aller-retour", () => {
    expect(readSavedOuting(JSON.parse(JSON.stringify(outing)))).toEqual(outing);
  });

  it("ouvre une sortie enregistrée avant l'ajout des nuits, et écarte celles dont le point n'existe plus", () => {
    const { nights, ...older } = outing;
    expect(nights).toEqual(["ajout-1"]);
    expect(readSavedOuting(older)?.nights).toEqual([]);
    expect(readSavedOuting({ ...outing, nights: ["ajout-1", "disparu"] })?.nights).toEqual(["ajout-1"]);
  });

  it("ouvre une sortie enregistrée avant les heures de départ par jour, et écarte les heures abîmées", () => {
    const { dayStarts, ...older } = outing;
    expect(dayStarts).toEqual(["07:30", "06:45"]);
    expect(readSavedOuting(older)?.dayStarts).toEqual([]);
    expect(readSavedOuting({ ...outing, dayStarts: ["07:30", "77:00"] })?.dayStarts).toEqual(["07:30", ""]);
  });

  it("ouvre une sortie enregistrée avant l'ajout des refuges notés, et écarte ceux qui sont abîmés", () => {
    const { huts, ...older } = outing;
    expect(huts).toHaveLength(1);
    expect(readSavedOuting(older)?.huts).toEqual([]);
    expect(readSavedOuting({ ...outing, huts: [{ id: "x" }, huts[0]] })?.huts).toEqual(huts);
  });

  it("ouvre une sortie enregistrée avant l'ajout de la date et des participants", () => {
    const { details, ...older } = outing;
    expect(details.days).toBe("2");
    expect(readSavedOuting(older)?.details).toEqual({ area: "", date: "", days: "", participants: [], checks: {} });
  });

  it("ouvre une sortie enregistrée avant la checklist, et écarte les lignes abîmées", () => {
    const { checklist, ...older } = outing;
    expect(checklist).toHaveLength(2);
    expect(readSavedOuting(older)?.checklist).toEqual([]);
    expect(readSavedOuting({ ...outing, checklist: [{ label: 4 }, { label: "Eau", done: 1 }] })?.checklist).toEqual([{ label: "Eau", done: false }]);
  });

  it("ouvre une sortie enregistrée avant le sac, et écarte les lignes abîmées", () => {
    const { pack, ...older } = outing;
    expect(pack).toHaveLength(2);
    expect(readSavedOuting(older)?.pack).toEqual([]);
    expect(readSavedOuting({ ...outing, pack: [{ name: 3 }, { name: "Eau", weight: { grams: 1000, basis: "estime" }, count: 2 }] })?.pack).toEqual([
      { name: "Eau", weight: { grams: 1000, basis: "estime" }, count: 2 },
    ]);
  });

  it("garde ce qui était préparé pour la variante, et écarte ce qui est abîmé", () => {
    const prep = { checkpoints: [{ id: "ajout-1", index: 2, name: "Col", origin: "ajout" }], tooFar: 1, turn: { checkpoint: "ajout-1", limit: "11:00" } };
    const variant = { fileName: "repli.gpx", text: "<gpx/>", demo: true as const, prep };
    expect(readSavedOuting({ ...outing, variant })?.variant).toEqual(variant);
    expect(readSavedOuting({ ...outing, variant: { ...variant, demo: "oui", prep: { checkpoints: "?", turn: 4 } } })?.variant).toEqual({
      fileName: "repli.gpx", text: "<gpx/>", prep: { checkpoints: [], tooFar: 0, turn: { checkpoint: "", limit: "" } },
    });
  });

  it("garde la cotation de la variante, relue pour l'activité de la sortie", () => {
    const rating = { scale: "cas-rando", grade: "T2", source: "Topo B", year: "2023" };
    const variant = { fileName: "repli.gpx", text: "<gpx/>", rating };
    expect(readSavedOuting({ ...outing, variant })?.variant).toEqual(variant);
    expect(readSavedOuting({ ...outing, variant: { ...variant, rating: { ...rating, scale: "cas-ski", year: 2023 } } })?.variant?.rating).toEqual({ ...rating, scale: "", year: "" });
  });

  it("relit un brouillon sans trace quand son lieu est lisible, et le refuse sinon", () => {
    const place = { kind: "massif" as const, name: "Écrins", where: "France", lat: 44.92, lng: 6.33, zoom: 10.8, source: "alpisafe" as const, url: null };
    const draft = { ...outing, main: null, variant: null, prep: { ...EMPTY_PREP, place } };
    expect(readSavedOuting(JSON.parse(JSON.stringify(draft)))).toEqual(draft);
    for (const prep of [null, EMPTY_PREP, { ...EMPTY_PREP, place: { ...place, lat: 200 } }]) {
      expect(readSavedOuting({ ...draft, prep })).toBeNull();
    }
  });

  it("ouvre une sortie enregistrée avant le parcours, et écarte une préparation abîmée sans perdre la trace", () => {
    const { prep, ...older } = outing;
    expect(prep).toBeNull();
    expect(readSavedOuting(older)).toEqual(outing);
    expect(readSavedOuting({ ...outing, prep: 4 })).toEqual(outing);
  });

  it("refuse ce qui n'est pas une sortie connue", () => {
    for (const value of [null, 3, "x", {}, { ...outing, version: 2 }, { ...outing, main: { fileName: "a" } }, { ...outing, id: "" }]) {
      expect(readSavedOuting(value)).toBeNull();
    }
  });

  it("écarte les morceaux abîmés sans perdre la trace", () => {
    const read = readSavedOuting({
      ...outing,
      variant: { fileName: 4 },
      timing: { start: 7 },
      checkpoints: [{ id: "a", index: -1, name: "x", origin: "ajout" }, { id: "b", index: 2, name: "Col", origin: "fichier" }, "?"],
      planB: null,
      rating: { activity: "inconnue", grade: "x".repeat(99), source: 12 },
    })!;
    expect(read.variant).toBeNull();
    expect(read.timing).toEqual(DEFAULT_TIMING);
    expect(read.checkpoints.map((c) => c.id)).toEqual(["b"]);
    expect(read.planB).toEqual(EMPTY_PLAN_B);
    expect(read.rating).toEqual({ activity: "", scale: "", grade: "x".repeat(20), source: "", year: "" });
  });

  it("ouvre une sortie cotée avant les référentiels, et écarte un référentiel d'une autre activité", () => {
    const older = { activity: "randonnee", grade: "T3", source: "Topo fictif" };
    expect(readSavedOuting({ ...outing, rating: older })?.rating).toEqual({ ...older, scale: "", year: "" });
    expect(readSavedOuting({ ...outing, rating: { ...outing.rating, scale: "cas-ski" } })?.rating.scale).toBe("");
  });
});

describe("cotation déclarée", () => {
  it("« non coté » ne veut jamais dire facile", () => {
    const shown = describeRating(EMPTY_RATING);
    expect(shown.title).toBe("Non coté");
    expect(shown.note).toContain("ne veut pas dire facile");
  });

  it("présente la saisie comme telle, avec sa source ou son absence", () => {
    expect(describeRating({ activity: "randonnee", scale: "", grade: " T3 ", source: "Topo fictif", year: "" })).toEqual({ title: "T3 · Randonnée", note: "Saisie par toi, d’après : Topo fictif." });
    expect(describeRating({ activity: "", scale: "", grade: "PD", source: "", year: "" })).toEqual({ title: "PD", note: "Source non renseignée : note d’où vient cette cotation." });
  });
});
