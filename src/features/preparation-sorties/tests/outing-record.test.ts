import { describe, expect, it } from "vitest";
import { checkStep, newDraft, visit, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { canValidate, prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { withRescue } from "@/features/preparation-sorties/logique/secours/contact";
import { sameContent } from "@/features/preparation-sorties/logique/sortie/merge";
import { modifiedAt, recording, stampEdit } from "@/features/preparation-sorties/logique/sortie/record";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

const PLACE: PrepPlace = { kind: "massif", name: "Vanoise", where: "France", lat: 45.38, lng: 6.83, zoom: 10, source: "alpisafe", url: null };
const draft = () => newDraft(PLACE, new Date("2026-12-01T10:00:00Z"), "a");
const at = (outing: SavedOuting, savedAt: string): SavedOuting => ({ ...outing, savedAt });
const LATER = "2026-12-05T08:00:00.000Z";

describe("dernière modification", () => {
  const stored = { ...draft(), editedAt: "2026-12-01T10:00:00.000Z" };

  it("ne bouge pas quand on ouvre ou change d'étape sans rien saisir", () => {
    const opened = at(visit(stored, "conditions"), LATER);
    expect(stampEdit(stored, opened, opened).editedAt).toBe(stored.editedAt);
  });

  it("ne bouge pas quand ouvrir « Relire » situe les zones de secours", () => {
    const opened = at(withRescue(stored, { area: { key: "vanoise", zones: ["FR"] } }), LATER);
    expect(stampEdit(stored, opened, opened).editedAt).toBe(stored.editedAt);
    const named = at(withRescue(opened, { worryAt: "19:00" }), LATER);
    expect(stampEdit(opened, named, named).editedAt).toBe(LATER);
  });

  it("suit un contenu changé", () => {
    const typed = at(withContent(stored, "repli", { prep: { triggers: "Vent" } }), LATER);
    expect(stampEdit(stored, typed, typed).editedAt).toBe(LATER);
  });

  it("une ancienne sortie garde sa date d'enregistrement tant que rien ne change", () => {
    const old = draft();
    const opened = at(visit(old, "meteo"), LATER);
    expect(stampEdit(old, opened, opened).editedAt).toBe(old.savedAt);
    expect(modifiedAt(old)).toBe(old.savedAt);
  });

  it("absente de l'appareil (compte, fichier), la sortie garde la sienne", () => {
    const mine = { ...draft(), editedAt: "2026-11-01T10:00:00.000Z" };
    expect(stampEdit(null, mine, at(mine, LATER)).editedAt).toBe(mine.editedAt);
  });

  it("ne compte pas comme une autre version dans une copie", () => {
    expect(sameContent(stored, { ...stored, editedAt: LATER })).toBe(true);
  });
});

describe("enregistrée par la personne", () => {
  it("brouillon, à jour, puis modifiée", () => {
    const stored = { ...draft(), editedAt: "2026-12-01T10:00:00.000Z" };
    expect(recording(stored)).toBe("jamais");
    // La saisie encore en attente part avec l'enregistrement : la sortie est à jour.
    const mine = at({ ...withContent(stored, "repli", { prep: { triggers: "Vent" } }), recordedAt: LATER }, "2026-12-05T08:00:00.050Z");
    const written = stampEdit(stored, mine, mine);
    expect(recording(written)).toBe("a-jour");
    const typed = at(withContent(written, "repli", { prep: { triggers: "Neige" } }), "2026-12-06T08:00:00.000Z");
    expect(recording(stampEdit(written, typed, typed))).toBe("modifiee");
  });

  it("l'enregistrement seul ne fait pas remonter la préparation", () => {
    const stored = { ...draft(), editedAt: "2026-12-01T10:00:00.000Z" };
    const mine = at({ ...stored, recordedAt: LATER }, LATER);
    expect(stampEdit(stored, mine, mine).editedAt).toBe(stored.editedAt);
  });

  it("un écran qui ne connaît pas la marque ne l'efface pas", () => {
    const stored = { ...draft(), editedAt: "2026-12-01T10:00:00.000Z", recordedAt: "2026-12-02T10:00:00.000Z" };
    const blind = at(draft(), LATER);
    expect(stampEdit(stored, blind, blind).recordedAt).toBe(stored.recordedAt);
  });

  it("relit les deux champs, écarte ceux qui sont abîmés, et accepte une ancienne sortie", () => {
    expect(readSavedOuting({ ...draft(), editedAt: LATER, recordedAt: LATER })).toMatchObject({ editedAt: LATER, recordedAt: LATER });
    for (const bad of [12, "hier", null]) {
      const read = readSavedOuting({ ...draft(), editedAt: bad, recordedAt: bad })!;
      expect(read).not.toHaveProperty("editedAt");
      expect(read).not.toHaveProperty("recordedAt");
    }
  });
});

describe("valider une étape", () => {
  it("seulement une étape à valider qui a un contenu", () => {
    const outing = withContent(draft(), "repli", { prep: { triggers: "Vent" } });
    expect(canValidate(outing, "repli")).toBe(true);
    expect(canValidate(outing, "conditions")).toBe(false);
    expect(canValidate(outing, "lieu")).toBe(false);
    expect(canValidate(draft(), "repli")).toBe(false);
  });

  it("validée et inchangée : plus rien à valider ; modifiée : à valider de nouveau", () => {
    const outing = checkStep(withContent(draft(), "repli", { prep: { triggers: "Vent" } }), "repli", new Date(2026, 11, 23, 14, 5).getTime());
    expect(canValidate(outing, "repli")).toBe(false);
    expect(prepStates(outing).repli).toMatchObject({ state: "verifiee", word: "Validée le 23/12", detail: "Validée par toi le 23 décembre à 14\u00a0h\u00a005." });
    expect(canValidate(withContent(outing, "repli", { prep: { triggers: "Neige" } }), "repli")).toBe(true);
  });

  it("ni une nuit au refuge complet, ni une sortie faite", () => {
    const night = { planned: true, hut: "Refuge", booking: "complet" as const, bookedFor: "", bookedHut: "" };
    expect(canValidate(withContent(draft(), "organisation", { prep: { night } }), "organisation")).toBe(false);
    expect(canValidate({ ...withContent(draft(), "repli", { prep: { triggers: "Vent" } }), status: "faite" }, "repli")).toBe(false);
  });
});
