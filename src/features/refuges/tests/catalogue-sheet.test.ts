import { describe, expect, it } from "vitest";
import { sheet, type SheetRow } from "@/features/refuges/logique/catalogue/sheet";
import { claim, structure, TODAY } from "./fixtures-catalogue";

const row = <Id extends SheetRow["row"]>(rows: SheetRow[], id: Id) => rows.find((r) => r.row === id) as Extract<SheetRow, { row: Id }>;
const stateOf = (rows: SheetRow[], id: string) => (rows.find((r) => r.row === id) as Extract<SheetRow, { state: unknown }>).state;
const of = (...claims: ReturnType<typeof claim>[]) => sheet(structure({ claims }), TODAY);
const fact = (rows: SheetRow[], id: "ouverture" | "services", field: string) =>
  (rows.find((r) => r.row === id) as Extract<SheetRow, { facts: unknown }>).facts.find((f) => f.field === field)!;

describe("lignes de la fiche", () => {
  it("dans l'ordre du cahier des charges, tout inconnu par défaut", () => {
    const rows = of();
    expect(rows.map((r) => r.row)).toEqual([
      "identite", "lieu", "ouverture", "gardiennage", "presence", "espaceHiver", "acces", "reservation", "services", "confirmation", "sources",
    ]);
    expect(stateOf(rows, "ouverture")).toMatchObject({ value: "inconnu", reliability: "inconnu" });
    expect(row(rows, "services").facts.map((f) => [f.field, f.status])).toEqual(
      ["capacite", "eau", "douche", "toilettes", "chauffage", "matelas", "repas", "electricite", "fauteuil"].map((field) => [field, "inconnu"]),
    );
    expect(row(rows, "confirmation").checks).toEqual([]);
  });

  it("scénario 1 : fermé, espace hiver disponible", () => {
    const rows = of(claim({ field: "ouverture", value: "ferme" }), claim({ field: "espaceHiver", value: "disponible" }));
    expect(stateOf(rows, "ouverture").value).toBe("ferme");
    expect(stateOf(rows, "espaceHiver").value).toBe("disponible");
  });

  it("scénario 2 : ouvert et non gardé, présence inconnue", () => {
    const rows = of(claim({ field: "ouverture", value: "ouvert" }), claim({ field: "gardiennage", value: "non-garde" }));
    expect(stateOf(rows, "presence").value).toBe("inconnu");
  });

  it("scénario 3 : une confirmation ancienne est inconnue, avec la dernière information", () => {
    const old = claim({ field: "ouverture", value: "ouvert", confirmedOn: "2026-10-01" });
    expect(stateOf(of(old), "ouverture")).toMatchObject({ value: "inconnu", reliability: "a-actualiser", lastKnown: old });
  });

  it("scénario 4 : un signalement ne remplace pas l'information officielle", () => {
    const rows = of(claim({ field: "ouverture", value: "ouvert", level: "verifie" }), claim({ field: "ouverture", value: "ferme", level: "signale" }));
    expect(stateOf(rows, "ouverture")).toMatchObject({ value: "ouvert", reliability: "signalement" });
  });

  it("scénario 8 : un import sans ouverture ni gardiennage n'en crée aucun, la période n'est pas un état", () => {
    const rows = of(claim({ field: "periodeHabituelle", value: "Jun-Sep", level: "importe", confirmedOn: null }));
    expect(stateOf(rows, "ouverture").value).toBe("inconnu");
    expect(stateOf(rows, "gardiennage").value).toBe("inconnu");
    expect(fact(rows, "ouverture", "periodeHabituelle")).toMatchObject({ status: "actuel", value: "Jun-Sep" });
  });

  it("une valeur ancienne ou sans date ne se lit pas comme actuelle", () => {
    for (const part of [{ confirmedOn: "2024-01-01" }, { confirmedOn: null, sourceDate: "2020-01-01" }, { confirmedOn: null, sourceDate: null }]) {
      const old = claim({ field: "douche", value: "oui", level: "importe", ...part });
      expect(fact(of(old), "services", "douche")).toEqual({ field: "douche", status: "ancien", value: null, claims: [old] });
    }
  });

  it("deux valeurs différentes : aucune n'est choisie", () => {
    const rows = of(claim({ field: "douche", value: "oui" }), claim({ field: "douche", value: "non", source: "refuges.info" }));
    expect(fact(rows, "services", "douche")).toMatchObject({ status: "contradictoire", value: null });
  });

  it("dernière confirmation : ce qui a été vérifié, champ par champ, sans les dates à venir", () => {
    const rows = of(
      claim({ field: "douche", value: "oui", confirmedOn: "2026-05-01" }),
      claim({ field: "eau", value: "oui", confirmedOn: "2026-05-01" }),
      claim({ field: "eau", value: "non", source: "refuges.info", confirmedOn: "2026-04-01" }),
      claim({ field: "capacite", value: "8", confirmedOn: "2027-01-01" }),
      claim({ field: "toilettes", value: "oui", confirmedOn: null }),
    );
    expect(row(rows, "confirmation").checks).toEqual([{ day: "2026-05-01", fields: ["douche", "eau"] }]);
  });

  it("identité, lieu, dernière confirmation et sources", () => {
    const reference = { source: "osm" as const, ref: "node/1", url: "https://www.openstreetmap.org/node/1", sourceDate: null, collectedOn: TODAY };
    const rows = sheet(structure({
      massif: "Vanoise", references: [reference], missingSince: "2026-12-01",
      claims: [claim({ field: "eau", value: "oui", confirmedOn: "2026-05-01" }), claim({ field: "site", value: "https://exemple.test", confirmedOn: "2026-06-01" })],
    }), TODAY);
    expect(row(rows, "identite")).toMatchObject({ name: "Refuge d'essai", category: "refuge", otherNames: [] });
    expect(row(rows, "lieu")).toMatchObject({ altitude: 2000, massif: "Vanoise", countries: ["FR"] });
    expect(row(rows, "confirmation").checks).toEqual([{ day: "2026-06-01", fields: ["site"] }, { day: "2026-05-01", fields: ["eau"] }]);
    expect(row(rows, "sources")).toMatchObject({ references: [reference], missingSince: "2026-12-01", facts: [{ field: "site", status: "actuel" }] });
  });
});
