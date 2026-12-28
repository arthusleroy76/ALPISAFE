import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EMPTY_DETAILS } from "@/features/preparation-sorties/logique/sortie/details";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { SAVED_VERSION, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { sheetFromSaved } from "@/features/preparation-sorties/logique/sortie/sheet-from-saved";
import { EMPTY_PLAN_B } from "@/features/preparation-sorties/logique/sortie/turnaround";

const gpxText = readFileSync("tests/fixtures/montee-fictive.gpx", "utf8");

const saved: SavedOuting = {
  version: SAVED_VERSION,
  id: "sortie-1",
  savedAt: "2026-12-10T08:00:00.000Z",
  title: "Montée fictive",
  status: "preparation",
  main: { fileName: "montee.gpx", text: gpxText, demo: false },
  variant: null,
  timing: DEFAULT_TIMING,
  checkpoints: [],
  tooFar: 0,
  planB: EMPTY_PLAN_B,
  rating: EMPTY_RATING,
  details: EMPTY_DETAILS,
  checklist: [],
  pack: [],
  huts: [],
  nights: [],
  dayStarts: [], prep: null, done: null,
};

describe("fiche rejouée depuis une sortie gardée sur l'appareil (hors ligne)", () => {
  it("rend la fiche sans aucun fichier GPX distant ni donnée glacier", () => {
    const result = sheetFromSaved(saved, { includeNames: false });
    expect(result.status).toBe("ok");
    if (result.status !== "ok") throw new Error("inattendu");
    expect(result.html).toContain("Montée fictive");
    expect(result.html).toContain("<!doctype html>");
    // Faite le jour de l'enregistrement, pas le jour de la lecture hors ligne.
    expect(result.html).toContain("jeudi 10 décembre 2026");
    expect(result.html).toContain("AlpiSafe ne lit que les contours des glaciers de Suisse et du Haut-Adige");
  });
  it("reprend la variante gardée, sans nom tant qu'il n'est pas demandé", () => {
    const withVariant: SavedOuting = {
      ...saved,
      details: { ...EMPTY_DETAILS, participants: ["Sam Fictif"] },
      variant: { fileName: "variante.gpx", text: gpxText, demo: false },
    };
    const anonymous = sheetFromSaved(withVariant, { includeNames: false });
    const named = sheetFromSaved(withVariant, { includeNames: true });
    expect(anonymous.status).toBe("ok");
    expect(named.status).toBe("ok");
    if (anonymous.status !== "ok" || named.status !== "ok") throw new Error("inattendu");
    expect(anonymous.html).toContain("Variante");
    expect(anonymous.html).not.toContain("Sam Fictif");
    expect(named.html).toContain("Sam Fictif");
  });
  it("dit que la fiche est illisible plutôt que de lever une erreur, sur un fichier corrompu", () => {
    const corrupted: SavedOuting = { ...saved, main: { ...saved.main!, text: "<gpx><trk><trkseg>" } };
    expect(sheetFromSaved(corrupted, { includeNames: false })).toEqual({ status: "unreadable" });
  });
  it("date la fiche selon le jour local de l'appareil, pas le jour UTC de l'enregistrement", () => {
    const previousTz = process.env.TZ;
    // UTC+14 : 23 h 30 UTC le 10 tombe déjà le 11 en heure locale, un jour que la version UTC ne verrait pas.
    process.env.TZ = "Pacific/Kiritimati";
    try {
      const lateInUtc: SavedOuting = { ...saved, savedAt: "2026-12-10T23:30:00.000Z" };
      const result = sheetFromSaved(lateInUtc, { includeNames: false });
      expect(result.status).toBe("ok");
      if (result.status !== "ok") throw new Error("inattendu");
      expect(result.html).toContain("vendredi 11 décembre 2026");
      expect(result.html).not.toContain("jeudi 10 décembre 2026");
    } finally {
      process.env.TZ = previousTz;
    }
  });
});
