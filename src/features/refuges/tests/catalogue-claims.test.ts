import { describe, expect, it } from "vitest";
import { readState, STATE_VALUES, VALID_DAYS, type Claim } from "@/features/refuges/logique/catalogue/claims";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";

const TODAY = "2026-12-25";

const claim = (part: Partial<Claim> & Pick<Claim, "field" | "value">): Claim => ({
  source: "osm", sourceDate: "2026-12-20", collectedOn: TODAY, confirmedOn: "2026-12-24",
  author: null, level: "declare", validDays: null, ...part,
});

const hut = (...claims: Claim[]): Structure => ({
  id: "r1", name: "Refuge d'essai", otherNames: [], category: "refuge", lat: 45.5, lng: 6.5, altitude: null,
  countries: ["FR"], region: null, massif: null, references: [], claims, missingSince: null,
});

describe("état d'une structure", () => {
  it("chaque état admet « inconnu » et l'est par défaut", () => {
    for (const [field, values] of Object.entries(STATE_VALUES)) {
      expect(values).toContain("inconnu");
      expect(readState(hut(), field as keyof typeof STATE_VALUES, TODAY)).toEqual({ value: "inconnu", reliability: "inconnu", claim: null, lastKnown: null });
    }
  });

  it("fermé, espace hiver disponible", () => {
    const structure = hut(claim({ field: "ouverture", value: "ferme" }), claim({ field: "espaceHiver", value: "disponible" }));
    expect(readState(structure, "ouverture", TODAY).value).toBe("ferme");
    expect(readState(structure, "espaceHiver", TODAY).value).toBe("disponible");
  });

  it("ouvert et non gardé : la présence reste inconnue", () => {
    const structure = hut(claim({ field: "ouverture", value: "ouvert" }), claim({ field: "gardiennage", value: "non-garde" }));
    expect(readState(structure, "presence", TODAY)).toMatchObject({ value: "inconnu", reliability: "inconnu" });
  });

  it("une confirmation ancienne est à actualiser, la dernière valeur connue reste lisible", () => {
    const old = claim({ field: "ouverture", value: "ouvert", confirmedOn: "2026-10-01" });
    expect(readState(hut(old), "ouverture", TODAY)).toEqual({ value: "inconnu", reliability: "a-actualiser", claim: null, lastKnown: old });
  });

  it("vaut jusqu'au dernier jour de sa durée, pas au-delà", () => {
    expect(VALID_DAYS.ouverture).toBe(14);
    expect(readState(hut(claim({ field: "ouverture", value: "ouvert", confirmedOn: "2026-12-11" })), "ouverture", TODAY).value).toBe("ouvert");
    expect(readState(hut(claim({ field: "ouverture", value: "ouvert", confirmedOn: "2026-12-10" })), "ouverture", TODAY).value).toBe("inconnu");
    expect(readState(hut(claim({ field: "ouverture", value: "ouvert", confirmedOn: "2026-12-10", validDays: 30 })), "ouverture", TODAY).value).toBe("ouvert");
  });

  it("un signalement ne remplace pas une information officielle, il change la fiabilité", () => {
    const official = claim({ field: "ouverture", value: "ouvert", level: "verifie" });
    const report = claim({ field: "ouverture", value: "ferme", level: "signale" });
    expect(readState(hut(official), "ouverture", TODAY).reliability).toBe("confirme");
    expect(readState(hut(official, report), "ouverture", TODAY)).toMatchObject({ value: "ouvert", reliability: "signalement", claim: official });
    expect(readState(hut(report), "ouverture", TODAY)).toMatchObject({ value: "inconnu", reliability: "signalement" });
  });

  it("un signalement périmé ne compte plus", () => {
    const report = claim({ field: "ouverture", value: "ferme", level: "signale", confirmedOn: "2026-11-01" });
    expect(readState(hut(report), "ouverture", TODAY).reliability).toBe("inconnu");
  });

  it("un import institutionnel sans ouverture ni gardiennage n'en crée aucun", () => {
    const structure = hut(claim({ field: "capacite", value: "40", level: "importe" }));
    expect(readState(structure, "ouverture", TODAY).reliability).toBe("inconnu");
    expect(readState(structure, "gardiennage", TODAY).reliability).toBe("inconnu");
  });

  it("un import sans confirmation n'est ni confirmé ni déclaré", () => {
    const imported = claim({ field: "reservation", value: "obligatoire", level: "importe", confirmedOn: null, sourceDate: TODAY });
    expect(readState(hut(imported), "reservation", TODAY)).toEqual({ value: "inconnu", reliability: "a-actualiser", claim: null, lastKnown: imported });
    expect(readState(hut({ ...imported, confirmedOn: TODAY }), "reservation", TODAY)).toMatchObject({ value: "obligatoire", reliability: "declare" });
  });

  it("un champ confirmé n'en rafraîchit pas un autre", () => {
    const structure = hut(claim({ field: "ouverture", value: "ouvert" }), claim({ field: "gardiennage", value: "garde", confirmedOn: "2025-06-01" }));
    expect(readState(structure, "gardiennage", TODAY).reliability).toBe("a-actualiser");
  });

  it.each(["2027-01-05", "2026-13-01", "hier"])("la date %s est tenue pour inconnue, jamais pour récente", (confirmedOn) => {
    const future = claim({ field: "ouverture", value: "ouvert", confirmedOn });
    expect(readState(hut(future), "ouverture", TODAY)).toMatchObject({ value: "inconnu", reliability: "a-actualiser" });
  });

  it("la source vérifiée passe avant une déclaration plus récente", () => {
    const verified = claim({ field: "ouverture", value: "ferme", level: "verifie", confirmedOn: "2026-12-20" });
    const declared = claim({ field: "ouverture", value: "ouvert" });
    expect(readState(hut(declared, verified), "ouverture", TODAY).value).toBe("ferme");
  });

  it("une valeur hors liste est ignorée", () => {
    expect(readState(hut(claim({ field: "ouverture", value: "peut-etre" })), "ouverture", TODAY).reliability).toBe("inconnu");
  });
});
