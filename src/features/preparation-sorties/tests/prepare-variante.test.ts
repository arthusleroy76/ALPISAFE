import { describe, expect, it } from "vitest";
import { parseGpx } from "@/shared/gpx/parse";
import { decisionId, readDecisions, setTurnaround, viewDecisions, withDecision } from "@/features/preparation-sorties/logique/parcours/decisions";
import { checkStep, newDraft, withContent, withDays, withTrack } from "@/features/preparation-sorties/logique/parcours/draft";
import { trackStamp, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { stillBeside, swapBlocked, swapIfUnchanged, swapVariant, variantLosses } from "@/features/preparation-sorties/logique/parcours/variant";
import { roadbook } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { compareRoutes, variantSide } from "@/features/preparation-sorties/logique/sortie/compare";
import { draftToGpx, elevateDraft, type DraftPoint } from "@/features/preparation-sorties/logique/sortie/draw";
import { DRAWN_FILE, isDrawnText } from "@/features/preparation-sorties/logique/sortie/drawn";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { sheetFromSaved } from "@/features/preparation-sorties/logique/sortie/sheet-from-saved";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";

const ecrins: PrepPlace = { kind: "massif", name: "Écrins", where: "France", lat: 44.92, lng: 6.33, zoom: 10.8, source: "alpisafe", url: null };
const track = (name: string, lat: number) =>
  `<?xml version="1.0"?><gpx version="1.1" creator="test"><wpt lat="${lat + 0.01}" lon="6"><name>Col ${name}</name></wpt><trk><name>${name}</name><trkseg>` +
  [0, 1, 2, 3].map((i) => `<trkpt lat="${lat + i * 0.005}" lon="6"><ele>${1000 + i * 100}</ele></trkpt>`).join("") +
  "</trkseg></trk></gpx>";
const A = track("Arête", 45);
const B = track("Vallon", 45.1);
const gpxA = parseGpx(A);
const gpxB = parseGpx(B);
const main = { fileName: "a.gpx", text: A, demo: false };
const CHANGED = "La trace a changé depuis que tu as préparé le repli.";

const start = (): SavedOuting => {
  const outing = withTrack(newDraft(ecrins, new Date("2026-12-31T10:00:00Z"), "s1"), main, ecrins);
  return withContent({ ...outing, variant: { fileName: "b.gpx", text: B } }, "repli", { prep: { triggers: "Vent fort" } });
};
const swapped = (outing: SavedOuting) => swapVariant(outing, gpxA, gpxB);
const back = (outing: SavedOuting) => swapVariant(outing, gpxB, gpxA);
const stored = (outing: SavedOuting) => readSavedOuting(JSON.parse(JSON.stringify(outing)))!;

describe("échange du plan principal et de la variante", () => {
  it("échange les traces sans toucher au lieu, à la date, au groupe ni aux notes", () => {
    const before = withContent(start(), "repli", { planB: { note: "Refuge du bas" }, details: { participants: ["Ana"] } });
    const after = swapped(before);
    expect(after.main).toEqual({ fileName: "b.gpx", text: B, demo: false });
    expect(after.variant).toMatchObject({ fileName: "a.gpx", text: A });
    expect(after.prep?.place).toEqual(before.prep?.place);
    expect(after.details).toEqual(before.details);
    expect(after.planB.note).toBe("Refuge du bas");
    expect(after.prep?.triggers).toBe("Vent fort");
    expect(after.checkpoints.map((point) => point.name)).toEqual(["Col Vallon"]);
  });

  it("aller-retour : la sortie de départ revient", () => {
    const before = withContent(
      { ...start(), checkpoints: [{ id: "ajout-1", index: 2, name: "Lac", origin: "ajout" }], rating: { ...EMPTY_RATING, grade: "T3" } },
      "repli", { planB: { checkpoint: "ajout-1", limit: "11:00" } },
    );
    expect(back(swapped(before))).toEqual(before);
  });

  it("aller-retour : la cotation et la préparation de la variante reviennent aussi", () => {
    const rating = { scale: "" as const, grade: "T4", source: "Topo fictif", year: "2024" };
    const prep = { checkpoints: [{ id: "ajout-1", index: 1, name: "Source", origin: "ajout" as const }], tooFar: 0, turn: { checkpoint: "ajout-1", limit: "10:00" } };
    const before = { ...start(), variant: { fileName: "b.gpx", text: B, rating, prep } };
    const after = swapped(before);
    expect(after.rating.grade).toBe("T4");
    expect(after.checkpoints).toEqual(prep.checkpoints);
    expect(after.planB).toMatchObject({ checkpoint: "ajout-1", limit: "10:00" });
    expect(back(after)).toEqual(before);
  });

  it("sortie enregistrée avant ce lot : variante sans préparation ni cotation", () => {
    const old = stored({ ...start(), prep: null, variant: { fileName: "b.gpx", text: B } });
    const after = stored(swapVariant({ ...old, prep: start().prep }, gpxA, gpxB));
    expect(after.main?.text).toBe(B);
    expect(after.variant).toEqual({ fileName: "a.gpx", text: A, prep: { checkpoints: [], tooFar: 0, turn: { checkpoint: "", limit: "" } } });
  });

  it("variante abîmée : écartée à la lecture, et rien à échanger", () => {
    const outing = stored({ ...start(), variant: { fileName: "b.gpx" } as never });
    expect(outing.variant).toBeNull();
    expect(swapped(outing)).toBe(outing);
  });

  it("les nuits ne suivent pas : aucune ne désigne un point de l'autre trace", () => {
    const before = { ...withDays(start(), "2"), checkpoints: [{ id: "fichier-0", index: 2, name: "Col Arête", origin: "fichier" as const }], nights: ["fichier-0"], dayStarts: ["07:00", "08:00"] };
    const after = swapped(before);
    expect(after.checkpoints[0]).toMatchObject({ id: "fichier-0", name: "Col Vallon" });
    expect(after.nights).toEqual([]);
    expect(after.dayStarts).toEqual(["07:00", "08:00"]);
  });

  it("retire les coches des étapes qui valaient pour l'autre trace, au retour aussi", () => {
    const written = withContent(withContent(start(), "organisation", { prep: { access: "Parking du haut" } }), "conditions", { prep: { terrain: [{ id: "n1", kind: "perso", text: "Névé", observedOn: "", area: "", source: "", addedOn: "", signs: [] }] } });
    const checked = (["conditions", "organisation", "repli"] as const).reduce((outing, step) => checkStep(outing, step, 1), written);
    expect(Object.keys(checked.prep!.checked)).toEqual(["conditions", "organisation", "repli"]);
    const after = swapped(checked);
    expect(after.prep!.checked).toEqual({});
    expect(after.prep!.checkedFor).toEqual({});
    expect(back(after)).toEqual({ ...checked, prep: { ...checked.prep!, checked: {}, checkedFor: {} } });
  });

  // 2 : la raison dès que la trace préparée n'est plus la principale.
  it("repli : une heure limite ou des déclencheurs seuls font dire que la trace a changé", () => {
    const limitOnly = withContent(withContent(start(), "repli", { prep: { triggers: "" } }), "repli", { planB: { limit: "11:00" } });
    for (const before of [limitOnly, start()]) {
      expect(prepStates(before).repli.reasons).toEqual([]);
      expect(prepStates(swapped(before)).repli.reasons).toEqual([CHANGED]);
      expect(prepStates(back(swapped(before))).repli.reasons).toEqual([]);
    }
  });

  it("chaque trace retrouve ses points de décision, et le repli dit que la trace a changé", () => {
    const stamp = trackStamp(A);
    const spot = { name: "Lac", index: 2, track: stamp, km: 1 };
    const before = withContent(withDecision(start(), decisionId(stamp, 2), spot, { watch: "La corniche" }), "repli", {});
    const after = swapped(before);
    expect(readDecisions(after.prep?.decisions)).toEqual(readDecisions(before.prep?.decisions));
    const rows = roadbook(gpxB.segments, after.checkpoints, null);
    expect(viewDecisions(readDecisions(after.prep?.decisions), rows, trackStamp(B), after.planB).points).toEqual([]);
    expect(prepStates(after).repli.reasons).toContain(CHANGED);
    expect(prepStates(back(after)).repli.reasons).toEqual([]);
  });

  it("une base de repli d'avant l'empreinte reçoit celle de l'ancienne trace", () => {
    const limited = withContent(start(), "repli", { planB: { limit: "11:00" } });
    const basis = { ...limited.prep!.basis.repli! };
    delete basis.track;
    const before = { ...limited, prep: { ...limited.prep!, basis: { ...limited.prep!.basis, repli: basis } } };
    const after = withContent(setTurnaround(swapped(before), "", []), "repli", { planB: { limit: "12:00" } });
    expect(prepStates(after).repli.reasons).toContain(CHANGED);
  });

  it("n'est pas proposé sur une sortie faite ni quand un compte rendu est noté", () => {
    const done: SavedOuting = { ...start(), status: "faite", done: { on: "2026-12-30", note: "" } };
    const reported: SavedOuting = { ...start(), done: { on: "2026-12-30", note: "", report: { times: { haut: { clock: "10:00" } } } } };
    for (const outing of [done, reported]) {
      expect(swapBlocked(outing)).toBe(true);
      expect(swapped(outing)).toBe(outing);
    }
    expect(swapBlocked({ ...start(), done: { on: "2026-12-30", note: "Beau" } })).toBe(false);
  });

  it("un tracé à la main reste dit en lignes droites des deux côtés", () => {
    const points: DraftPoint[] = [{ lat: 45.1, lon: 6, name: "" }, { lat: 45.103, lon: 6, name: "" }];
    const text = draftToGpx(points, elevateDraft(points, () => 1500));
    const before = { ...start(), variant: { fileName: DRAWN_FILE, text } };
    const after = swapVariant(before, gpxA, parseGpx(text));
    expect(isDrawnText(after.main!.text)).toBe(true);
    const sides = compareRoutes(
      { gpx: parseGpx(after.main!.text), rating: after.rating, checkpoints: after.checkpoints, turn: { checkpoint: "", limit: "" } },
      variantSide({ gpx: gpxA }, ""), { timing: DEFAULT_TIMING, severalDays: false, thisYear: 2026 },
    );
    expect(sides.groups[1].rows[0].main.why).toContain("route en lignes droites");
  });
});

describe("ce qui part avec la variante", () => {
  const holding = (variant: SavedOuting["variant"]) => variantLosses({ ...start(), variant });
  const prep = (patch: object) => ({ fileName: "b.gpx", text: B, prep: { checkpoints: [], tooFar: 0, turn: { checkpoint: "", limit: "" }, ...patch } });
  const drawnText = draftToGpx([{ lat: 45.1, lon: 6, name: "" }, { lat: 45.103, lon: 6, name: "" }]);

  it("rien tant qu'elle n'a ni point ajouté, ni demi-tour, ni cotation, ni point de décision", () => {
    expect(holding({ fileName: "b.gpx", text: B })).toEqual([]);
    expect(holding(prep({ checkpoints: [{ id: "fichier-0", index: 1, name: "Col", origin: "fichier" }] }))).toEqual([]);
    expect(holding({ fileName: "b.gpx", text: B, rating: { scale: "", grade: "", source: "", year: "" } })).toEqual([]);
    expect(holding(null)).toEqual([]);
  });

  it("un tracé dessiné à la main compte, et se dit perdu", () => {
    expect(holding({ fileName: DRAWN_FILE, text: drawnText })).toEqual(["le tracé dessiné à la main, qui ne se retrouve pas dans un fichier"]);
    // Réimporté d'un fichier, le même tracé s'y retrouve.
    expect(holding({ fileName: "export.gpx", text: drawnText })).toEqual(["le tracé dessiné à la main"]);
  });

  it("ne nomme que ce qui existe", () => {
    expect(holding(prep({ checkpoints: [{ id: "ajout-1", index: 1, name: "Lac", origin: "ajout" }] }))).toEqual(["1 point de passage ajouté"]);
    expect(holding(prep({ turn: { checkpoint: "", limit: "11:00" } }))).toEqual(["son demi-tour"]);
    expect(holding({ fileName: "b.gpx", text: B, rating: { scale: "", grade: "T2", source: "", year: "" } })).toEqual(["sa cotation"]);
    const stamp = trackStamp(B);
    const noted = withDecision(start(), decisionId(stamp, 2), { name: "Lac", index: 2, track: stamp, km: 1 }, { watch: "Corniche" });
    expect(variantLosses(noted)).toEqual(["l’endroit sur la trace de 1 point de décision"]);
  });
});

describe("demandes dépassées", () => {
  it("ne pose rien si la sortie ou la trace n'est plus celle du clic", () => {
    const clicked = start();
    expect(stillBeside(clicked, clicked)).toBe(true);
    expect(stillBeside(clicked, { ...clicked, main: { ...main, text: B } })).toBe(false);
    expect(stillBeside(clicked, { ...clicked, main: null })).toBe(false);
    expect(stillBeside(clicked, { ...clicked, id: "s2" })).toBe(false);
    expect(stillBeside(clicked, null)).toBe(false);
  });

  it("n'échange pas si la trace, la variante ou les nuits ont changé depuis l'accord", () => {
    const seen = { ...withDays(start(), "2"), checkpoints: [{ id: "ajout-1", index: 2, name: "Bivouac", origin: "ajout" as const }] };
    expect(swapIfUnchanged(seen, seen, gpxA, gpxB).main?.text).toBe(B);
    for (const now of [{ ...seen, nights: ["ajout-1"] }, { ...seen, main: { ...main, text: B } }, { ...seen, variant: { fileName: "c.gpx", text: A } }, { ...seen, id: "s2" }]) {
      expect(swapIfUnchanged(now, seen, gpxA, gpxB)).toBe(now);
    }
  });
});

describe("tableau de comparaison", () => {
  const climb = parseGpx('<gpx version="1.1" creator="t"><trk><trkseg><trkpt lat="45" lon="6"><ele>1000</ele></trkpt><trkpt lat="45.01" lon="6"><ele>1300</ele></trkpt></trkseg></trk></gpx>');
  const turn = { checkpoint: "", limit: "" };
  const groups = (a: typeof climb, b: typeof climb) => compareRoutes(
    { gpx: a, rating: EMPTY_RATING, checkpoints: [], turn }, variantSide({ gpx: b }, ""), { timing: DEFAULT_TIMING, severalDays: false, thisYear: 2026 },
  ).groups;

  it("dit que deux parcours différents ne se comparent pas", () => {
    expect(groups(gpxA, gpxB)[1].warnings).toContain("Si les deux traces ne couvrent pas le même parcours, distance, montée, descente et durée ne se comparent pas.");
  });

  it("dit pour chaque trace concernée que le retour n'est pas compté", () => {
    expect(groups(gpxA, climb)[2].warnings).toContain("La variante : aucune descente dans cette trace, le retour n’est pas compté.");
    expect(groups(climb, gpxA)[2].warnings).toContain("La trace principale : aucune descente dans cette trace, le retour n’est pas compté.");
    const round = parseGpx('<gpx version="1.1" creator="t"><trk><trkseg><trkpt lat="45" lon="6"><ele>1000</ele></trkpt><trkpt lat="45.01" lon="6"><ele>1300</ele></trkpt><trkpt lat="45" lon="6"><ele>1000</ele></trkpt></trkseg></trk></gpx>');
    expect(groups(round, round)[2].warnings.join()).not.toContain("retour n’est pas compté");
  });

  it("la fiche dit les deux", () => {
    const up = '<gpx version="1.1" creator="t"><trk><name>Montée seule</name><trkseg><trkpt lat="45" lon="6"><ele>1000</ele></trkpt><trkpt lat="45.01" lon="6"><ele>1300</ele></trkpt></trkseg></trk></gpx>';
    const result = sheetFromSaved({ ...start(), variant: { fileName: "m.gpx", text: up } }, { includeNames: false });
    const sheet = result.status === "ok" ? result.html : "";
    expect(sheet).toContain("La variante : aucune descente dans cette trace");
    expect(sheet).toContain("ne couvrent pas le même parcours");
  });
});

describe("deux fenêtres", () => {
  it("un échange d'un côté et une note écrite de l'autre gardent les deux", () => {
    const base = withContent(start(), "repli", { planB: { limit: "11:00" } });
    const note = withContent(base, "repli", { planB: { note: "Écrite ailleurs" } });
    for (const out of [mergeOutings(base, swapped(base), note, "2027-01-01T10:00:00Z"), mergeOutings(base, note, swapped(base), "2027-01-01T10:00:00Z")]) {
      expect(out.main?.text).toBe(B);
      expect(out.variant?.text).toBe(A);
      expect(out.variant?.prep?.turn.limit).toBe("11:00");
      expect(out.planB).toMatchObject({ limit: "", note: "Écrite ailleurs" });
    }
  });

  const AT = "2027-01-01T10:00:00Z";
  const both = (base: SavedOuting, typed: SavedOuting) => [mergeOutings(base, swapped(base), typed, AT), mergeOutings(base, typed, swapped(base), AT)];

  it("une cotation saisie pendant un échange suit la trace pour laquelle elle a été saisie", () => {
    const base = start();
    for (const out of both(base, { ...base, rating: { ...base.rating, grade: "T3" } })) {
      expect(out.main?.text).toBe(B);
      expect(out.rating.grade).toBe("");
      expect(out.variant?.rating?.grade).toBe("T3");
    }
  });

  it("une heure limite saisie pendant un échange reste à sa trace", () => {
    const base = start();
    for (const out of both(base, withContent(base, "repli", { planB: { limit: "11:00" } }))) {
      expect(out.main?.text).toBe(B);
      expect(out.planB.limit).toBe("");
      expect(out.variant?.prep?.turn.limit).toBe("11:00");
    }
  });
});
