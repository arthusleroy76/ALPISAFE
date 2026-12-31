import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseGpx } from "@/shared/gpx/parse";
import { newDraft, withTrack } from "@/features/preparation-sorties/logique/parcours/draft";
import { drawingLosses, drawPlace, withElevated } from "@/features/preparation-sorties/logique/parcours/drawing";
import { decisionId, withDecision } from "@/features/preparation-sorties/logique/parcours/decisions";
import { trackStamp, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { addDraftPoint, draftToGpx, elevateDraft, type DraftPoint } from "@/features/preparation-sorties/logique/sortie/draw";
import { drawnAway, DRAWN_FILE, isDrawn, isDrawnText, isResumable } from "@/features/preparation-sorties/logique/sortie/drawn";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { trackKey, withRelief, type TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";
import { compareRoutes } from "@/features/preparation-sorties/logique/sortie/compare";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { buildSheet } from "@/features/preparation-sorties/logique/sortie/sheet";
import { buildSynthesis } from "@/features/preparation-sorties/logique/sortie/synthesis";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { parseC2cRoute } from "@/features/itineraires/logique/c2c";
import { routeToGpx } from "@/features/itineraires/logique/route-gpx";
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
    expect(drawingLosses(full)).toEqual(["1 point de passage ajouté", "les nuits placées sur la trace", "les heures de départ des jours suivants", "la variante", "le choix du point de demi-tour", "l’endroit sur la trace de 1 point de décision"]);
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
    const after = withElevated(before, main.text, text, []);
    expect(after.main).toEqual({ ...main, text });
    expect(after.prep!.place).toEqual(before.prep!.place);
    expect(after.prep!.basis.lieu).toEqual(before.prep!.basis.lieu);
  });
  it("ne s'applique pas si la trace a changé", () => {
    const before = drawn();
    expect(withElevated(before, "autre", text, [])).toBe(before);
  });
  it("ne s'applique pas si ce qui serait perdu a changé depuis l'accord", () => {
    const added = { ...drawn(), checkpoints: [{ id: "ajout-1", index: 1, name: "Lac", origin: "ajout" as const }] };
    expect(withElevated(added, main.text, text, [])).toBe(added);
    expect(withElevated(added, main.text, text, drawingLosses(added))).not.toBe(added);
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

const drawnSentence = "Altitudes lues sur le modèle de relief Mapterhorn le long de lignes droites : ce ne sont pas des mesures GPS. Montée, descente, point haut et horaire peuvent être trop hauts comme trop bas.";
const elevatedText = draftToGpx(points, elevateDraft(points, () => 1500));
const routeFixture = (name: string): unknown => JSON.parse(readFileSync(`tests/fixtures/routes/${name}.json`, "utf8"));
const route = parseC2cRoute(routeFixture("c2c-itineraire"), routeFixture("c2c-historique"))!;
const online = routeToGpx(route, "2026-12-30", route.segments.map((segment) => segment.map((_, i) => 1000 + i)));
const sheetOf = (text: string) => buildSheet({ title: "t", demo: false, madeOn: "2026-12-30", gpx: parseGpx(text), checkpoints: [], timing: DEFAULT_TIMING, planB: drawn().planB, rating: EMPTY_RATING, details: drawn().details, includeNames: false, checklist: [], pack: [], huts: [], nights: [], dayStarts: [] } as never);

describe("altitudes du relief jamais dites du fichier", () => {
  it("fiche : un tracé dessiné complété et un itinéraire en ligne le disent", () => {
    expect(sheetOf(elevatedText)).toContain(drawnSentence);
    expect(sheetOf(main.text)).not.toContain("Altitudes lues");
    expect(sheetOf(online)).toContain("Altitudes des points lues sur le modèle de relief, pas mesurées.");
    expect(sheetOf(online)).not.toContain("au choix de la personne");
  });
  it("comparaison : la réserve est écrite", () => {
    for (const text of [elevatedText, online]) {
      const side = { gpx: parseGpx(text), rating: EMPTY_RATING, checkpoints: [], turn: { checkpoint: "", limit: "" } };
      expect(JSON.stringify(compareRoutes(side, side, { timing: DEFAULT_TIMING, severalDays: false, thisYear: 2026 }))).toContain("altitudes du relief");
    }
  });
  it("synthèse : altitudes du relief, et la lecture sous des lignes droites", () => {
    for (const text of [elevatedText, online]) {
      const synthesis = buildSynthesis({
        gpx: parseGpx(text), now: 0, available: { weather: false, webcams: false }, weather: null,
        avalanche: { entries: [], withoutBulletin: [], unreachable: [], frenchMassifMissing: false },
        aspects: { status: "unknown" }, huts: [], webcams: { step: "not-loaded" }, toVerify: [],
      });
      const facts = synthesis.lines.find((line) => line.id === "avalanche")!.facts.join(" ");
      expect(facts).toContain("altitudes du relief");
      expect(facts.includes("lu sous des lignes droites")).toBe(text === elevatedText);
    }
  });
});

describe("Relire : terrain d'un tracé dessiné", () => {
  const read = (text: string): TrackTerrain => ({
    track: trackKey(text), readAt: 1,
    slopes: { status: "failed" },
    glaciers: { asked: [], failed: [], truncated: false, border: [], uncovered: [], uncoveredM: 0, uncoveredTotal: 0, crossed: [], crossedTotal: 0 },
    bulletin: null,
  });
  it("dit qu'il est lu sous des lignes droites", () => {
    const review = buildReview(withRelief(drawn(), read(main.text)), new Date("2026-12-30T10:00:00Z"));
    const line = [...review.toCheck, ...review.filled].find((item) => item.id === "relief")!;
    expect(line.detail).toContain("Tracé à la main : lu sous des lignes droites, pas sous un chemin.");
  });
});

describe("lieu gardé loin du début du tracé dessiné", () => {
  it("est signalé dès que le lieu n'est pas le premier point, sans seuil", () => {
    const at = (place: PrepPlace) => drawnAway(withTrack(drawn(), main, place));
    const first: PrepPlace = { ...ecrins, kind: "carte", lat: 45, lng: 6 };
    expect(at(first)).toBe(false);
    expect(at({ ...first, lat: 45.000002 })).toBe(true);
    expect(at(ecrins)).toBe(true);
    const imported = { ...drawn(), main: { ...main, fileName: "f.gpx", text: "<gpx/>" } };
    expect(drawnAway(imported)).toBe(false);
  });
});

describe("lieu pris au premier point d'un tracé dessiné", () => {
  it("n'est pas dit loin, coordonnées à décimales comprises, altitudes ajoutées ou non", () => {
    const list = addDraftPoint(addDraftPoint([], { lat: 44.92000049, lon: 6.3299996 }), { lat: 44.93123456, lon: 366.34 });
    for (const text of [draftToGpx(list), draftToGpx(list, elevateDraft(list, () => 1500))]) {
      expect(drawnAway(withTrack(drawn(), { ...main, text }, drawPlace(null, list[0])))).toBe(false);
    }
  });
});

describe("tracé dessiné repassé par un autre outil", () => {
  const others = [
    main.text.replaceAll("\n", "\r\n"),
    main.text.replaceAll("><", ">\n  <"),
    main.text.replace(/lat="([^"]+)" lon="([^"]+)"/g, "lon='$2'\n lat='$1'"),
  ];
  it("reste reconnu, avec son premier point", () => {
    for (const text of others) {
      expect(text).not.toBe(main.text);
      expect(isDrawnText(text)).toBe(true);
      expect(drawnAway({ main: { text }, prep: { place: { lat: 45, lng: 6 } } })).toBe(false);
      expect(drawnAway({ main: { text }, prep: { place: { lat: 45.1, lng: 6 } } })).toBe(true);
    }
  });
});

describe("textes validés par l'expert montagne", () => {
  it("altitudes ajoutées et route en lignes droites, mot pour mot", () => {
    expect(frExplorateur.draw.elevated).toBe("Altitudes du modèle de relief ajoutées, tous les 100 m sur tes lignes droites : ce ne sont pas des mesures GPS. Le chemin réel peut contourner une croupe ou un ravin que ta ligne traverse, ou monter et descendre là où elle ne le montre pas. Montée, descente, point haut et horaire peuvent donc être trop hauts comme trop bas.");
    expect(frAtelier.schedule.straightLines).toBe("Route en lignes droites : la distance réelle est probablement plus grande, et la durée peut être plus longue ou plus courte.");
  });
});
