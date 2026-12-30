import { describe, expect, it } from "vitest";
import { parseGpx } from "@/shared/gpx/parse";
import { newDraft, withTrack } from "@/features/preparation-sorties/logique/parcours/draft";
import { drawingLosses, drawPlace, withElevated } from "@/features/preparation-sorties/logique/parcours/drawing";
import { decisionId, withDecision } from "@/features/preparation-sorties/logique/parcours/decisions";
import { trackStamp, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { draftToGpx, elevateDraft, type DraftPoint } from "@/features/preparation-sorties/logique/sortie/draw";
import { DRAWN_FILE, isDrawn, isResumable } from "@/features/preparation-sorties/logique/sortie/drawn";
import { sheetFromSaved } from "@/features/preparation-sorties/logique/sortie/sheet-from-saved";

const points: DraftPoint[] = [{ lat: 45, lon: 6, name: "" }, { lat: 45.009, lon: 6, name: "Col fictif" }];
const ecrins: PrepPlace = { kind: "massif", name: "Écrins", where: "France", lat: 44.92, lng: 6.33, zoom: 10.8, source: "alpisafe", url: null };
const main = { fileName: DRAWN_FILE, text: draftToGpx(points), demo: false };
const drawn = () => withTrack(newDraft(ecrins, new Date("2026-12-30T10:00:00Z"), "s1"), main, ecrins);

describe("lieu d'un tracé dessiné", () => {
  it("garde un lieu choisi dans la recherche ou sur la carte", () => {
    for (const kind of ["lieu", "carte"] as const) {
      const place: PrepPlace = { ...ecrins, kind, name: "Refuge fictif" };
      expect(drawPlace(place, points[0])).toBe(place);
    }
  });
  it("prend sinon le premier point, avec le massif choisi pour repère", () => {
    expect(drawPlace(null, points[0])).toEqual({ kind: "carte", source: "carte", name: "Tracé à la main", where: "", lat: 45, lng: 6, zoom: 12, url: null });
    expect(drawPlace(ecrins, points[0])).toMatchObject({ kind: "carte", where: "Écrins", lat: 45, lng: 6 });
    expect(drawPlace({ ...ecrins, kind: "gpx", name: "Autre trace" }, points[0])).toMatchObject({ kind: "carte", where: "" });
    expect(drawPlace({ ...ecrins, kind: "itineraire" }, points[0])).toMatchObject({ kind: "carte", where: "" });
  });
});

describe("ce qu'on perd en remplaçant un tracé dessiné", () => {
  it("rien quand la sortie n'a que la trace et ses points nommés", () => {
    expect(drawingLosses(drawn())).toEqual([]);
  });
  it("nomme les points ajoutés, les nuits, les départs, la variante, le demi-tour et les points de décision", () => {
    const base = drawn();
    const track = trackStamp(base.main!.text);
    const full = withDecision({
      ...base,
      checkpoints: [{ id: "ajout-1", index: 1, name: "Lac", origin: "ajout" as const }, { id: "fichier-0", index: 1, name: "Col fictif", origin: "fichier" as const }],
      nights: ["ajout-1"], dayStarts: ["08:00"], variant: { fileName: "v.gpx", text: main.text },
      planB: { ...base.planB, checkpoint: "ajout-1", limit: "11:00" },
    }, decisionId(track, 1), { name: "Lac", index: 1, track, km: 1 }, {});
    expect(drawingLosses(full)).toEqual(["1 point de passage ajouté", "les nuits placées sur la trace", "les heures de départ des jours suivants", "la variante", "le choix du point de demi-tour", "1 point de décision"]);
  });
  it("ne compte pas les décisions d'une autre trace", () => {
    const other = withDecision(drawn(), decisionId("autre", 1), { name: "Ailleurs", index: 1, track: "autre", km: 1 }, {});
    expect(drawingLosses(other)).toEqual([]);
  });
});

describe("altitudes du relief", () => {
  const text = draftToGpx(points, elevateDraft(points, () => 1500));
  it("joint le même tracé complété, sans toucher au lieu ni à ce qui est à revoir", () => {
    const before = drawn();
    const after = withElevated(before, main.text, text);
    expect(after.main).toEqual({ ...main, text });
    expect(after.prep!.place).toEqual(before.prep!.place);
    expect(after.prep!.basis.lieu).toEqual(before.prep!.basis.lieu);
  });
  it("ne s'applique pas si la trace a changé", () => {
    const before = drawn();
    expect(withElevated(before, "autre", text)).toBe(before);
  });
});

describe("reconnaître un tracé dessiné", () => {
  it("par son nom de fichier ou le nom de sa trace, avec ou sans altitude", () => {
    const elevated = parseGpx(draftToGpx(points, elevateDraft(points, () => 1500)));
    expect(isDrawn(DRAWN_FILE, null)).toBe(true);
    expect(isDrawn("repris.gpx", parseGpx(main.text))).toBe(true);
    expect(isDrawn("repris.gpx", elevated)).toBe(true);
    expect(isDrawn("autre.gpx", parseGpx('<gpx><trk><trkseg><trkpt lat="45" lon="6"/><trkpt lat="45.1" lon="6"/></trkseg></trk></gpx>'))).toBe(false);
    expect(isResumable(parseGpx(main.text))).toBe(true);
    expect(isResumable(elevated)).toBe(false);
  });
});

describe("fiche d'un tracé dessiné", () => {
  it("dit qu'il est fait à la main, avec ou sans altitude", () => {
    for (const text of [main.text, draftToGpx(points, elevateDraft(points, () => 1500))]) {
      const result = sheetFromSaved({ ...drawn(), main: { ...main, text } }, { includeNames: false });
      if (result.status !== "ok") throw new Error("inattendu");
      expect(result.html).toContain("Tracé fait à la main, en lignes droites entre des points posés");
      expect(result.html).not.toContain("Calculé depuis le fichier de la trace.");
    }
  });
});
