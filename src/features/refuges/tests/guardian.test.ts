import { describe, expect, it } from "vitest";
import type { Declaration, OwnDeclaration } from "@/features/refuges/logique/declarations";
import { currentByField, directDraft, foldCount, guardedHuts, mergeDeclarations, needsConfirmation, replacedBy, replacesPresence } from "@/features/refuges/logique/guardian";
import { parisDay } from "@/features/refuges/logique/paris-day";

// Déclarations et refuges fictifs.
const TODAY = "2027-01-15";
const declaration = (over: Partial<Declaration> = {}): Declaration => ({
  structure: "r000000000001", field: "ouverture", value: "ouvert", role: "gardien",
  start: "2027-01-10", end: null, declaredOn: "2027-01-10", confirmedOn: "2027-01-10", validDays: 14, ...over,
});

describe("espace gardien", () => {
  it("lit le jour à l'heure de Paris", () => {
    expect(parisDay(new Date("2027-01-14T23:30:00Z"))).toBe("2027-01-15");
    expect(parisDay(new Date("2027-07-14T21:59:00Z"))).toBe("2027-07-14");
  });

  it("un refuge par fiche, avec ses rôles ; la publication directe d'une habilitation suffit", () => {
    expect(guardedHuts([
      { structure: "r000000000001", role: "contributeur", directPublication: false },
      { structure: "r000000000001", role: "gardien", directPublication: true },
      { structure: "r000000000002", role: "contributeur", directPublication: false },
    ])).toEqual([
      { structure: "r000000000001", target: "r000000000001", sources: ["r000000000001"], others: [], directs: ["r000000000001"], roles: ["contributeur", "gardien"], directPublication: true },
      { structure: "r000000000002", target: "r000000000002", sources: ["r000000000002"], others: [], directs: [], roles: ["contributeur"], directPublication: false },
    ]);
  });

  it("réunit les fiches fusionnées : le neuf part sur l'identifiant courant s'il est habilité, sinon sur l'ancien", () => {
    const moved = { r000000000009: "r000000000001" };
    const old = { structure: "r000000000009", role: "gardien", directPublication: true } as const;
    expect(guardedHuts([old, { structure: "r000000000001", role: "gardien", directPublication: false }], moved)).toEqual([
      { structure: "r000000000001", target: "r000000000001", sources: ["r000000000001", "r000000000009"], others: [], directs: ["r000000000009"], roles: ["gardien"], directPublication: false },
    ]);
    expect(guardedHuts([old], moved)[0]).toMatchObject({ structure: "r000000000001", target: "r000000000009", directPublication: true });
  });

  it("nomme les identifiants de la même fiche sur lesquels le compte n'a pas de droit", () => {
    const moved = { r000000000009: "r000000000001", r000000000008: "r000000000001", r000000000007: "r000000000002" };
    const at = (structure: string) => guardedHuts([{ structure, role: "gardien", directPublication: true }], moved)[0].others;
    expect(at("r000000000001")).toEqual(["r000000000009", "r000000000008"]);
    expect(at("r000000000009")).toEqual(["r000000000001", "r000000000008"]);
  });

  describe("fiches réunies : ce que la fiche publique montre, dans son ordre", () => {
    const FICHE = "r000000000001";
    const OLD = "r000000000009";
    const own = (id: string, over: Partial<OwnDeclaration> = {}): OwnDeclaration => ({ ...declaration(), id, state: "publiee", mine: true, ...over });

    it("ajoute les déclarations d'un identifiant non habilité, qui ne sont pas les siennes", () => {
      const mine = own("a");
      const other = declaration({ structure: OLD, value: "ferme", end: "2027-02-01" });
      const merged = mergeDeclarations([mine], [other, declaration()], [FICHE]);
      expect(merged).toHaveLength(2);
      expect(merged[0]).toMatchObject({ ...other, state: "publiee", mine: false });
      expect(merged[1]).toBe(mine);
    });

    it("à jour égal, suit l'ordre commun de la base, pas celui des identifiants", () => {
      const first = own("a", { value: "ouvert" });
      const second = own("b", { structure: OLD, value: "ferme" });
      const order = [declaration({ structure: OLD, value: "ferme" }), declaration({ value: "ouvert" })];
      expect(mergeDeclarations([first, second], order, [FICHE, OLD]).map((item) => item.id)).toEqual(["b", "a"]);
      expect(mergeDeclarations([first, second], order.toReversed(), [FICHE, OLD]).map((item) => item.id)).toEqual(["a", "b"]);
    });

    it("garde les propositions en attente et une publication arrivée entre les deux lectures, sans rien inventer", () => {
      const waiting = own("w", { state: "en_attente" });
      const fresh = own("f", { field: "eau", value: "oui" });
      const merged = mergeDeclarations([waiting, fresh], [declaration({ field: "repas", value: "oui" })], [FICHE]);
      expect(merged.map((item) => item.id).sort()).toEqual(["f", "w"]);
    });
  });

  it("dit ce que la base remplacera : une fermeture datée de même début, sur le même identifiant", () => {
    const closure = declaration({ value: "ferme", start: TODAY, end: "2027-02-15" });
    const open = declaration({ value: "ferme", start: TODAY });
    const draft = { field: "ouverture" as const, value: "ferme", start: TODAY, end: "2027-01-25" };
    expect(replacedBy(draft, [closure, open], "r000000000001")).toEqual([closure, open]);
    expect(replacedBy({ ...draft, start: "2027-01-16" }, [closure, open], "r000000000001")).toEqual([]);
    expect(replacedBy({ ...draft, end: null }, [closure, open], "r000000000001")).toEqual([]);
    expect(replacedBy({ ...draft, value: "ouvert" }, [closure], "r000000000001")).toEqual([]);
    expect(replacedBy(draft, [closure], "r000000000002")).toEqual([]);
    // Ni une valeur contraire, ni la même déclaration, ni un texte libre : la base empile les textes.
    expect(replacedBy(draft, [declaration({ start: TODAY }), { ...closure, end: draft.end }], "r000000000001")).toEqual([]);
    const text = declaration({ field: "restrictions", value: "Fictif", start: TODAY });
    expect(replacedBy({ field: "restrictions", value: "Autre", start: TODAY, end: TODAY }, [text], "r000000000001")).toEqual([]);
  });

  it("une touche déclare à partir d'aujourd'hui, sans fin ; la présence pour aujourd'hui seulement", () => {
    expect(directDraft("ouverture", "ferme", TODAY)).toEqual({ field: "ouverture", value: "ferme", start: TODAY, end: null });
    expect(directDraft("presence", "present", TODAY)).toEqual({ field: "presence", value: "present", start: TODAY, end: TODAY });
  });

  it("range ce qui vaut aujourd'hui par champ, chaque texte avec son statut", () => {
    const fresh = declaration({ field: "information", value: "Passerelle retirée", validDays: 7, confirmedOn: TODAY });
    const old = declaration({ field: "information", value: "Eau coupée", validDays: 7, confirmedOn: "2027-01-01" });
    const fields = currentByField([declaration(), fresh, old, declaration({ start: "2027-02-01" })], TODAY);
    expect(fields.get("ouverture")).toEqual([{ declaration: declaration(), status: "actuel" }]);
    expect(fields.get("information")).toEqual([{ declaration: fresh, status: "actuel" }, { declaration: old, status: "a-actualiser" }]);
    expect(fields.get("eau")).toBeUndefined();
  });

  it("compte les champs déclarés d'un bloc replié, et ceux à actualiser", () => {
    const stale = declaration({ field: "douche", value: "oui", confirmedOn: "2026-11-01", validDays: 30 });
    const fields = currentByField([declaration({ field: "eau", value: "oui" }), stale], TODAY);
    expect(foldCount(fields, ["eau", "douche", "repas"])).toEqual({ declared: 2, stale: 1 });
    expect(foldCount(fields, ["capacite"])).toEqual({ declared: 0, stale: 0 });
  });

  it("ne confirme que le retrait d'une fermeture ou d'une restriction publiée, datée ou non", () => {
    const own = { id: "a", state: "publiee" as const, mine: true };
    expect(needsConfirmation({ ...declaration({ value: "ferme", end: TODAY }), ...own })).toBe(true);
    expect(needsConfirmation({ ...declaration({ field: "restrictions", value: "Fictif" }), ...own })).toBe(true);
    expect(needsConfirmation({ ...declaration({ value: "ferme" }), ...own })).toBe(true);
    expect(needsConfirmation({ ...declaration({ end: TODAY }), ...own })).toBe(false);
    expect(needsConfirmation({ ...declaration({ value: "ferme", end: TODAY }), ...own, state: "en_attente" })).toBe(false);
  });

  it("remplace sans question la seule absence du jour par une présence du jour", () => {
    const absent = declaration({ field: "presence", value: "absent", start: TODAY, end: TODAY });
    const draft = directDraft("presence", "present", TODAY);
    expect(replacesPresence(draft, [absent], TODAY)).toBe(true);
    expect(replacesPresence(draft, [{ ...absent, end: "2027-01-20" }], TODAY)).toBe(false);
    expect(replacesPresence(draft, [{ ...absent, start: "2027-01-14" }], TODAY)).toBe(false);
    expect(replacesPresence({ ...draft, end: "2027-01-20" }, [absent], TODAY)).toBe(false);
    expect(replacesPresence(directDraft("acces", "normal", TODAY), [absent], TODAY)).toBe(false);
    expect(replacesPresence(draft, [], TODAY)).toBe(false);
  });
});
