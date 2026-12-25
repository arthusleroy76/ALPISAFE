import { describe, expect, it } from "vitest";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { EMPTY_PREP, readPrep, stepContent, type TerrainNote } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";

const note = { id: "a", kind: "terrain", text: "Vu au col", observedOn: "", area: "", source: "", addedOn: "" } as const;
const read = (value: object) => readPrep({ terrain: [value] })!.terrain[0];
const outing = (terrain: TerrainNote[]) => readSavedOuting({
  id: "o1", version: 1, title: "Essai", savedAt: "2026-12-23T08:00:00.000Z",
  prep: { ...EMPTY_PREP, place: { kind: "massif", name: "Vanoise", where: "", lat: 45.3, lng: 6.8, zoom: 10, source: "alpisafe", url: null }, terrain },
}) as SavedOuting;

describe("signes d’avalanche d’un retour de terrain", () => {
  it("se lisent avec tolérance : liste vide par défaut, valeurs inconnues écartées", () => {
    expect(read(note).signs).toEqual([]);
    expect(read({ ...note, signs: "spontanee" }).signs).toEqual([]);
    expect(read({ ...note, signs: ["spontanee", "aucun", "spontanee", "signe"] }).signs).toEqual(["signe", "spontanee"]);
  });

  it("ne changent pas l’empreinte d’une sortie qui n’en a pas", () => {
    const plain = outing([read(note)]);
    expect(stepContent(plain, "conditions")).toEqual([["a", "terrain", "Vu au col", "", "", ""]]);
    expect(stepContent(outing([read({ ...note, signs: ["recente"] })]), "conditions")).toEqual([["a", "terrain", "Vu au col", "", "", "", ["recente"]]]);
  });

  it("suivent leur ligne quand deux écrans écrivent", () => {
    const base = outing([read(note)]);
    const mine = outing([read({ ...note, signs: ["declenchement"] })]);
    const stored = { ...base, title: "Renommée ailleurs" };
    expect(mergeOutings(base, mine, stored, base.savedAt).prep!.terrain[0].signs).toEqual(["declenchement"]);
  });

  it("sont écrits en mots dans la relecture", () => {
    const review = buildReview(outing([read({ ...note, signs: ["signe", "recente"] })]), new Date("2026-12-23T09:00:00Z"));
    expect(review.notes.find((line) => line.id === "note-a")!.detail).toContain("Signes notés : Signe de danger (bruit sourd, fissure), Avalanche récente");
  });
});
