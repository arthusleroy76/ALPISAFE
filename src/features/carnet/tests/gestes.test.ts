import { describe, expect, it } from "vitest";
import { cancel, dayFor, markDone, postpone, resume, withDoneNote } from "@/features/carnet/logique/gestes";
import { toSave } from "@/features/preparation-sorties/composants/atelier/useSaveOuting";
import { NOTE_MAX } from "@/features/preparation-sorties/logique/parcours/prep";
import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import type { OutingState } from "@/features/preparation-sorties/composants/atelier/useOuting";
import { sortie } from "./sorties";

const dated = sortie("a", { date: "2027-02-01" });

describe("gestes du carnet", () => {
  it("prend la date de la sortie comme jour fait, seulement quand elle n'est pas à venir", () => {
    expect(dayFor(dated, "2027-02-01")).toBe("2027-02-01");
    expect(dayFor(dated, "2027-01-31")).toBe("");
    expect(dayFor(sortie("b"), "2027-02-01")).toBe("");
  });
  it("garde la note quand la sortie n'est pas faite finalement, puis redite faite", () => {
    const noted = withDoneNote(markDone(dated, "2027-02-01"), "Neige dure au col");
    const back = resume(noted);
    expect(back.status).toBe("preparation");
    expect(markDone(back, "2027-02-02").done).toEqual({ on: "2027-02-02", note: "Neige dure au col" });
    expect(markDone(dated, "2027-02-01").status).toBe("faite");
  });
  it("coupe la note à 600 caractères et ne note rien sur une sortie jamais faite", () => {
    expect(withDoneNote(markDone(dated, "2027-02-01"), "x".repeat(900)).done?.note).toHaveLength(NOTE_MAX);
    expect(withDoneNote(dated, "rien").done).toBeNull();
  });
  it("reporte en vidant la date, et annule en la gardant", () => {
    const later = postpone(dated);
    expect([later.status, later.details.date]).toEqual(["reportee", ""]);
    const off = cancel(dated);
    expect([off.status, off.details.date]).toEqual(["annulee", "2027-02-01"]);
  });
});

describe("la carte réenregistre la sortie", () => {
  it("porte le jour fait et la note", () => {
    const done = { on: "2027-02-01", note: "Belle trace" };
    const track = { fileName: "a.gpx", text: "<gpx/>", demo: false, gpx: { name: "a" } } as unknown as LoadedTrack;
    const state = { ...dated, status: "faite", done, variant: null, title: "a" } as unknown as OutingState;
    expect(toSave(track, state, "a").done).toEqual(done);
  });
});
