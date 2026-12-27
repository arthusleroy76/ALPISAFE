import { describe, expect, it } from "vitest";
import type { Declaration } from "@/features/refuges/logique/declarations";
import { currentByField, directDraft, guardedHuts, hutName, parisDay } from "@/features/refuges/logique/guardian";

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

  it("un refuge par structure, avec ses rôles ; la publication directe d'une habilitation suffit", () => {
    const row = { id: "h", expiresOn: null };
    expect(guardedHuts([
      { ...row, structure: "r000000000001", role: "contributeur", directPublication: false },
      { ...row, structure: "r000000000001", role: "gardien", directPublication: true },
      { ...row, structure: "r000000000002", role: "contributeur", directPublication: false },
    ])).toEqual([
      { structure: "r000000000001", roles: ["contributeur", "gardien"], directPublication: true },
      { structure: "r000000000002", roles: ["contributeur"], directPublication: false },
    ]);
  });

  it("retrouve le nom d'un refuge, même sous un ancien identifiant", () => {
    const points = [{ id: "r000000000002", name: "Refuge Fictif" }, { id: "r000000000003", name: null }];
    expect(hutName("r000000000001", points, { r000000000001: "r000000000002" })).toBe("Refuge Fictif");
    expect(hutName("r000000000003", points, {})).toBeNull();
    expect(hutName("r000000000009", points, {})).toBeNull();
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
});
