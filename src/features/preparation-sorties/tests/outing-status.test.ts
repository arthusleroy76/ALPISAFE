import { describe, expect, it } from "vitest";
import { applyOutcome, changedSince, readStatus, snapshotOf } from "@/features/preparation-sorties/logique/sortie/status";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { AREA_MAX, readDetails } from "@/features/preparation-sorties/logique/sortie/details";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { EMPTY_PLAN_B } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { EMPTY_DETAILS } from "@/features/preparation-sorties/logique/sortie/details";

const outing: SavedOuting = {
  version: 1, id: "s1", savedAt: "2026-12-18T10:00:00.000Z", title: "Boucle fictive", status: "preparation",
  main: { fileName: "a.gpx", text: "<gpx>grand</gpx>", demo: false }, variant: null, timing: DEFAULT_TIMING, checkpoints: [], tooFar: 0,
  planB: EMPTY_PLAN_B, rating: EMPTY_RATING, details: { ...EMPTY_DETAILS, date: "2026-12-20" }, checklist: [], pack: [], huts: [], nights: [], dayStarts: [], prep: null, done: null,
};

describe("état de la sortie", () => {
  it("lit les quatre états, et prend « en préparation » pour tout le reste", () => {
    expect(readStatus("reportee")).toBe("reportee");
    expect(readStatus("annulee")).toBe("annulee");
    expect(readStatus("preparation")).toBe("preparation");
    expect(readStatus("faite")).toBe("faite");
    for (const bad of [undefined, null, 4, "", "terminee", {}]) expect(readStatus(bad)).toBe("preparation");
  });

  it("ouvre une sortie enregistrée avant l'état et le secteur", () => {
    const { status, ...older } = outing;
    expect(status).toBe("preparation");
    const read = readSavedOuting(older);
    expect(read?.status).toBe("preparation");
    expect(read?.details.area).toBe("");
    expect(readSavedOuting({ ...outing, status: "reportee" })?.status).toBe("reportee");
    expect(readSavedOuting({ ...outing, status: "n'importe quoi" })?.status).toBe("preparation");
  });

  it("lit le secteur : texte seulement, 80 caractères au plus", () => {
    expect(readDetails({ area: "Beaufortain" }).area).toBe("Beaufortain");
    expect(readDetails({ area: "x".repeat(200) }).area).toHaveLength(AREA_MAX);
    expect(AREA_MAX).toBe(80);
    for (const bad of [4, null, ["a"], {}]) expect(readDetails({ area: bad }).area).toBe("");
  });
});

describe("report et annulation", () => {
  const now = { status: "preparation" as const, date: "2026-12-20" };
  it("une autre date remet en préparation", () => {
    expect(applyOutcome("new-date", { status: "reportee", date: "" }, "2027-01-10")).toEqual({ status: "preparation", date: "2027-01-10" });
  });
  it("reporter sans date retire la date", () => {
    expect(applyOutcome("no-date", now)).toEqual({ status: "reportee", date: "" });
  });
  it("annuler garde la date", () => {
    expect(applyOutcome("cancel", now)).toEqual({ status: "annulee", date: "2026-12-20" });
  });
  it("laisser en brouillon ne change rien", () => {
    expect(applyOutcome("draft", now)).toEqual(now);
  });
});

describe("changements non enregistrés", () => {
  it("rien ne change : l'identifiant et l'heure d'enregistrement ne comptent pas", () => {
    expect(changedSince(snapshotOf(outing), snapshotOf({ ...outing, id: "autre", savedAt: "2027-01-01T00:00:00.000Z" }))).toBe(false);
  });
  it("l'ordre des clés ne compte pas", () => {
    const shuffled = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(outing).reverse()))) as SavedOuting;
    expect(changedSince(snapshotOf(outing), snapshotOf(shuffled))).toBe(false);
  });
  it("un champ saisi, l'état, ou un GPX différent comptent", () => {
    const base = snapshotOf(outing);
    expect(changedSince(base, snapshotOf({ ...outing, title: "Autre" }))).toBe(true);
    expect(changedSince(base, snapshotOf({ ...outing, status: "annulee" }))).toBe(true);
    expect(changedSince(base, snapshotOf({ ...outing, details: { ...outing.details, area: "Vanoise" } }))).toBe(true);
    expect(changedSince(base, snapshotOf({ ...outing, main: { ...outing.main!, text: "<gpx>autre</gpx>" } }))).toBe(true);
    expect(changedSince(base, snapshotOf({ ...outing, variant: { fileName: "v.gpx", text: "<gpx/>" } }))).toBe(true);
  });
  it("le texte GPX n'est pas relu quand c'est la même chaîne", () => {
    const text = "x".repeat(1_000_000);
    const a = snapshotOf({ ...outing, main: { ...outing.main!, text } });
    const b = snapshotOf({ ...outing, main: { ...outing.main!, text } });
    expect(a.main).toBe(text);
    expect(changedSince(a, b)).toBe(false);
  });
});
