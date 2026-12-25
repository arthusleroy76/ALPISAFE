import { describe, expect, it } from "vitest";
import { addParticipant, describeDate, EMPTY_DETAILS, parseDays, PARTICIPANTS_MAX, readDetails } from "@/features/preparation-sorties/logique/sortie/details";

describe("nombre de jours", () => {
  it("vaut un jour tant que rien n'est saisi", () => {
    expect(parseDays("")).toBe(1);
    expect(parseDays(" 3 ")).toBe(3);
  });
  it("refuse ce qui n'est pas un nombre entier de 1 à 30, sans corriger", () => {
    for (const raw of ["0", "31", "2,5", "2.5", "-1", "deux", "1e1"]) expect(parseDays(raw), raw).toBeNull();
  });
});

describe("participants", () => {
  it("ajoute un nom nettoyé et ignore le vide et les doublons", () => {
    const one = addParticipant([], "  Alix   Fictif ");
    expect(one).toEqual(["Alix Fictif"]);
    expect(addParticipant(one, "alix fictif")).toBe(one);
    expect(addParticipant(one, "   ")).toBe(one);
    expect(addParticipant(one, "Sam")).toEqual(["Alix Fictif", "Sam"]);
  });
  it("borne la longueur du nom et la taille de la liste", () => {
    expect(addParticipant([], "a".repeat(80))[0]).toHaveLength(40);
    const full = Array.from({ length: PARTICIPANTS_MAX }, (_, i) => `P${i}`);
    expect(addParticipant(full, "Un de trop")).toBe(full);
  });
});

describe("date de la sortie", () => {
  it("s'écrit en toutes lettres, avec le jour", () => {
    expect(describeDate("2026-12-05", "2026-11-30")).toEqual({ label: "samedi 5 décembre 2026", past: false });
    expect(describeDate("2026-11-30", "2026-11-30")?.past).toBe(false);
    expect(describeDate("2026-11-29", "2026-11-30")?.past).toBe(true);
  });
  it("ne dit rien d'une date absente ou impossible", () => {
    for (const raw of ["", "2026-02-30", "05/12/2026", "2026-13-01"]) expect(describeDate(raw, "2026-11-30"), raw).toBeNull();
  });
});

describe("détails relus depuis le stockage", () => {
  it("garde ce qui est valable et écarte le reste", () => {
    expect(readDetails({ date: "2026-12-05", days: "2", participants: ["Sam", 4, "", "Sam", "Alix"], checks: { Sam: { dva: "declare" }, Inconnu: { dva: "declare" } } })).toEqual({ area: "", date: "2026-12-05", days: "2", participants: ["Sam", "Alix"], checks: { Sam: { dva: "declare" } } });
    expect(readDetails({ date: 4, days: null, participants: "Sam" })).toEqual(EMPTY_DETAILS);
    expect(readDetails(undefined)).toEqual(EMPTY_DETAILS);
  });
});
