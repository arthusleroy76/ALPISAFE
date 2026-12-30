import { describe, expect, it } from "vitest";
import { average, draftErrors, EMPTY_DRAFT, losesEntries, ofHut, parseReviews, REVIEWS_MAX, reviewsFull, readShared, removeReview, saveReview, visitAge, type Review } from "@/features/refuges/logique/avis";

const HUT = "r000000000001";
const TODAY = "2026-12-30";
const review: Review = { id: "a1", hut: HUT, rating: 4, visitedOn: "2026-08-12", state: "ouvert", access: "Sentier sec", comment: "Accueil simple." };
const draft = { ...EMPTY_DRAFT, rating: 4, visitedOn: "2026-08-12" };

describe("avis de la personne", () => {
  it("exige une note de 1 à 5 et une date de visite qui n'est pas dans le futur", () => {
    expect(draftErrors(EMPTY_DRAFT, TODAY)).toEqual(["rating", "date"]);
    expect(draftErrors(draft, TODAY)).toEqual([]);
    expect(draftErrors({ ...draft, visitedOn: TODAY }, TODAY)).toEqual([]);
    expect(draftErrors({ ...draft, visitedOn: "2026-12-31" }, TODAY)).toEqual(["future"]);
    expect(draftErrors({ ...draft, visitedOn: "2026-02-30" }, TODAY)).toEqual(["date"]);
    expect(draftErrors({ ...draft, rating: 6 }, TODAY)).toEqual(["rating"]);
    expect(draftErrors({ ...draft, rating: 2.5 }, TODAY)).toEqual(["rating"]);
  });

  it("relit les données : entrées abîmées écartées, textes bornés, état inconnu vidé", () => {
    const raw = JSON.stringify([review, { ...review, id: "a2", rating: 9 }, { ...review, id: "a3", visitedOn: "hier" }, { ...review, id: "a4", state: "ouvert ?", access: "x".repeat(400), comment: 3 }, "rien"]);
    const read = parseReviews(raw);
    expect(read.map((r) => r.id)).toEqual(["a1", "a4"]);
    expect(read[1]).toMatchObject({ state: null, access: "x".repeat(200), comment: "" });
    expect(parseReviews("pas du JSON")).toEqual([]);
  });

  it("modifie sans doublon, supprime, et ne rend que les avis du refuge, visite la plus récente d'abord", () => {
    const later = { ...review, id: "a2", visitedOn: "2026-09-01" };
    const elsewhere = { ...review, id: "a3", hut: "r000000000009" };
    const list = saveReview(saveReview(saveReview([], review), later), elsewhere);
    const edited = saveReview(list, { ...review, rating: 2 });
    expect(edited).toHaveLength(3);
    expect(ofHut(edited, [HUT]).map((r) => [r.id, r.rating])).toEqual([["a2", 4], ["a1", 2]]);
    expect(removeReview(edited, "a2").map((r) => r.id)).not.toContain("a2");
  });

  it("au-delà du plafond, un ajout est refusé sans rien faire disparaître ; une modification passe", () => {
    const full = Array.from({ length: REVIEWS_MAX }, (_, n) => ({ ...review, id: `a${n}` }));
    expect(reviewsFull(full)).toBe(true);
    expect(reviewsFull(full.slice(1))).toBe(false);
    expect(saveReview(full, { ...review, id: "neuf" })).toBe(full);
    expect(saveReview(full, { ...review, id: "a5", rating: 1 })[5].rating).toBe(1);
  });

  it("dit quand réécrire une valeur gardée en perdrait une partie", () => {
    expect(losesEntries(null, parseReviews)).toBe(false);
    expect(losesEntries(JSON.stringify([review]), parseReviews)).toBe(false);
    expect(losesEntries("[{", parseReviews)).toBe(true);
    expect(losesEntries('{"a":1}', parseReviews)).toBe(true);
    expect(losesEntries(JSON.stringify([review, { ...review, id: "a2", rating: 9 }]), parseReviews)).toBe(true);
  });

  it("moyenne des seuls avis donnés, rien sans avis", () => {
    expect(average([])).toBeNull();
    expect(average([review, { ...review, rating: 3 }, { ...review, rating: 3 }])).toBeCloseTo(3.33, 2);
  });

  it("dit l'âge d'une visite en mots", () => {
    expect(visitAge("2026-12-30", TODAY, "fr-FR")).toBe("aujourd’hui");
    expect(visitAge("2026-12-27", TODAY, "fr-FR")).toBe("il y a 3 jours");
    expect(visitAge("2026-08-12", TODAY, "fr-FR")).toBe("il y a 4 mois");
    expect(visitAge("2025-01-12", TODAY, "fr-FR")).toBe("il y a 23 mois");
    expect(visitAge("2024-12-30", TODAY, "fr-FR")).toBe("il y a 2 ans");
    expect(visitAge("2024-08-12", TODAY, "fr-FR")).toBe("il y a 2 ans");
    expect(visitAge("2026-08-12", TODAY, "en-GB")).toBe("4 months ago");
  });

  it("relit les avis partagés sans rien inventer", () => {
    const row = { id: "0f8fad5b-d9cb-469f-a165-70867728950e", note: 5, visite: "2026-07-01", etat_constate: "partiel", acces: "", retour: "Bien.", de_moi: false, cle: null };
    expect(readShared({ total: 2, moyenne: 4.5, avis: [row, { ...row, note: 0 }] })).toEqual({
      total: 2, average: 4.5, reviews: [{ id: row.id, rating: 5, visitedOn: "2026-07-01", state: "partiel", access: "", comment: "Bien.", mine: false, key: null }],
    });
    expect(readShared(null)).toBeNull();
    expect(readShared({ total: "2", avis: [] })).toBeNull();
  });
});
