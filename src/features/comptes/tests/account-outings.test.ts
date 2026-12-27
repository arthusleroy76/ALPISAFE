import { describe, expect, it } from "vitest";
import { readAccountOuting, saveSortieOutcome, sortieOutcome } from "@/features/comptes/logique/outings";
import { SUMMARY_COLUMNS } from "@/features/comptes/donnees/account-outings";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

const minimal: SavedOuting = {
  version: 1,
  id: "sortie-1",
  savedAt: "2026-12-10T08:00:00.000Z",
  title: "Boucle fictive",
  status: "preparation",
  main: { fileName: "fictive.gpx", text: "<gpx/>", demo: false },
  variant: null,
  timing: { start: "", pause: "0", pace: { flatKmH: "4", ascentMH: "400", descentMH: "600" } },
  checkpoints: [],
  tooFar: 0,
  planB: { checkpoint: "", limit: "", note: "" },
  rating: { activity: "", scale: "", grade: "", source: "", year: "" },
  details: { date: "", days: "", participants: [], checks: {}, area: "" },
  checklist: [],
  pack: [],
  huts: [],
  nights: [],
  dayStarts: [], prep: null, done: null,
};

describe("saveSortieOutcome", () => {
  it("répond « ok » sans erreur", () => {
    expect(saveSortieOutcome(null)).toBe("ok");
  });
  it("répond « limite » pour le code et le message posés par le déclencheur SQL", () => {
    expect(saveSortieOutcome({ code: "P0001", message: "sorties_limite" })).toBe("limite");
  });
  it("répond « taille » pour le contrôle Postgres dépassé sur `data`, nommé par défaut `..._data_check`", () => {
    expect(saveSortieOutcome({ code: "23514", message: "new row for relation \"sorties\" violates check constraint \"sorties_data_check\"" })).toBe("taille");
  });
  it("répond « refuse » pour un autre contrôle dépassé (identifiant ou titre trop long)", () => {
    expect(saveSortieOutcome({ code: "23514", message: "new row for relation \"sorties\" violates check constraint \"sorties_id_check\"" })).toBe("refuse");
  });
  it("répond « refuse » pour une date illisible par Postgres", () => {
    expect(saveSortieOutcome({ code: "22007", message: "invalid input syntax for type timestamp" })).toBe("refuse");
  });
  it("répond « acces-refuse » quand la sécurité ligne par ligne refuse la requête (rôle anonyme ou reconnu mais refusé)", () => {
    expect(saveSortieOutcome({ code: "42501", message: "permission denied for table sorties" })).toBe("acces-refuse");
  });
  it("répond « non-connecte » quand le jeton n'est plus valable du tout côté PostgREST", () => {
    expect(saveSortieOutcome({ code: "PGRST301", message: "JWT expired" })).toBe("non-connecte");
    expect(saveSortieOutcome({ code: "PGRST302", message: "JWT expired" })).toBe("non-connecte");
  });
  it("répond « panne » pour un service injoignable, trop sollicité ou en panne", () => {
    expect(saveSortieOutcome({ message: "Failed to fetch" })).toBe("panne");
    expect(saveSortieOutcome({ message: "Too Many Requests", status: 429 })).toBe("panne");
    expect(saveSortieOutcome({ message: "Internal Server Error", status: 500 })).toBe("panne");
  });
  it("ne confond pas un autre code P0001 avec la limite : il faut aussi le message", () => {
    expect(saveSortieOutcome({ code: "P0001", message: "autre chose" })).toBe("panne");
  });
});

describe("sortieOutcome", () => {
  it("répond « ok » sans erreur", () => {
    expect(sortieOutcome(null)).toBe("ok");
  });
  it("répond « acces-refuse » pour un refus de la sécurité ligne par ligne", () => {
    expect(sortieOutcome({ code: "42501" })).toBe("acces-refuse");
  });
  it("répond « non-connecte » pour un jeton qui n'est plus valable", () => {
    expect(sortieOutcome({ code: "PGRST301" })).toBe("non-connecte");
  });
  it("répond « refuse » pour un contrôle Postgres dépassé ou une date illisible", () => {
    expect(sortieOutcome({ code: "23514" })).toBe("refuse");
    expect(sortieOutcome({ code: "22007" })).toBe("refuse");
  });
  it("répond « panne » pour toute autre erreur", () => {
    expect(sortieOutcome({ message: "Service Unavailable", status: 503 })).toBe("panne");
  });
});

describe("readAccountOuting", () => {
  it("relit une ligne dont `data` est une sortie valide", () => {
    expect(readAccountOuting({ data: minimal })).toEqual(minimal);
  });
  it("renvoie `null` quand `data` est illisible", () => {
    expect(readAccountOuting({ data: { version: 1 } })).toBeNull();
    expect(readAccountOuting({ data: null })).toBeNull();
  });
  it("renvoie `null` sans ligne", () => {
    expect(readAccountOuting(null)).toBeNull();
    expect(readAccountOuting(undefined)).toBeNull();
  });
});

describe("SUMMARY_COLUMNS", () => {
  it("ne demande jamais `data` : la liste des sorties du compte ne charge pas les traces GPX", () => {
    const columns = SUMMARY_COLUMNS.split(",").map((column) => column.trim());
    expect(columns).not.toContain("data");
    expect(columns).toEqual(expect.arrayContaining(["id", "title", "saved_at", "updated_at"]));
  });
});
