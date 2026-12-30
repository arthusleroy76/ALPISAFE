import { describe, expect, it } from "vitest";
import { recall } from "@/features/carnet/logique/rappel";
import { confirmStep, newDraft, withContent, withTrack } from "@/features/preparation-sorties/logique/parcours/draft";
import { withAltitudes } from "@/features/preparation-sorties/logique/parcours/altitudes";
import { decisionId, readDecisions, withDecision } from "@/features/preparation-sorties/logique/parcours/decisions";
import { trackStamp, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { areaKey, zonesKept } from "@/features/preparation-sorties/logique/secours/area";
import { parseGpx } from "@/shared/gpx/parse";
import { withReliefBlock } from "@/shared/gpx/relief-block";

const place: PrepPlace = { kind: "gpx", name: "Boucle fictive", where: "", lat: 45.1, lng: 6.2, zoom: 12, source: "gpx", url: null };
const file = `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="45.1" lon="6.2"/><trkpt lat="45.11" lon="6.21"/><trkpt lat="45.12" lon="6.22"/></trkseg></trk></gpx>`;
const relief = withReliefBlock(file, parseGpx(file).segments, [[1000, 1200, 1100]]);
const main = { fileName: "f.gpx", text: file, demo: false };
const fileStamp = trackStamp(file);
const reliefStamp = trackStamp(relief);
const spot = (track: string) => ({ name: "Col fictif", index: 1, track, km: 1.3 });

/** Une sortie avec tout ce qui désigne des points ou des positions de sa trace. */
function prepared() {
  let outing = withTrack(newDraft(place, new Date("2026-12-30T08:00:00Z"), "s1"), main, place);
  outing = {
    ...outing,
    variant: { fileName: "v.gpx", text: file, demo: false },
    checkpoints: [{ id: "p1", index: 1, name: "Col fictif", origin: "ajout" as const }],
    nights: ["p1"],
    dayStarts: ["08:00"],
    planB: { ...outing.planB, checkpoint: "p1", limit: "11:00" },
    details: { ...outing.details, date: "2027-01-15", days: "2" },
  };
  outing = withDecision(outing, decisionId(fileStamp, 1), spot(fileStamp), { watch: "Vent" });
  outing = withDecision(outing, decisionId("autre", 4), { ...spot("autre"), index: 4 }, { watch: "Ancienne trace" });
  return withContent(outing, "repli", { prep: { triggers: "Brouillard" } });
}

describe("changer les altitudes de la trace", () => {
  it("garde le tracé, les points, les nuits, les départs, la variante, le demi-tour, le lieu et le titre", () => {
    const before = prepared();
    const after = withAltitudes(before, file, relief);
    expect(after.main).toEqual({ ...main, text: relief });
    for (const key of ["variant", "checkpoints", "nights", "dayStarts", "planB", "title"] as const) expect(after[key]).toEqual(before[key]);
    expect(after.prep?.place).toEqual(place);
  });

  it("reporte les points de décision de la trace courante, sans toucher aux autres, et les rend au retour", () => {
    const before = prepared();
    const after = withAltitudes(before, file, relief);
    const moved = readDecisions(after.prep?.decisions);
    expect(moved[decisionId(reliefStamp, 1)]).toMatchObject({ track: reliefStamp, watch: "Vent", index: 1 });
    expect(moved[decisionId(fileStamp, 1)]).toBeUndefined();
    expect(moved[decisionId("autre", 4)]).toEqual(readDecisions(before.prep?.decisions)[decisionId("autre", 4)]);
    const back = withAltitudes(after, relief, file);
    expect(back.main?.text).toBe(file);
    expect(readDecisions(back.prep?.decisions)).toEqual(readDecisions(before.prep?.decisions));
  });

  it("demande de relire le repli, et ne le demande plus au retour aux altitudes du fichier", () => {
    const before = confirmStep(prepared(), "repli");
    const after = withAltitudes(before, file, relief);
    const state = prepStates(after).repli;
    expect(state.state).toBe("a-revoir");
    expect(state.reasons).toContain("La trace a changé depuis tes heures limites et points de décision.");
    expect(after.prep?.checked.repli).toBeUndefined();
    expect(prepStates(withAltitudes(after, relief, file)).repli.reasons).toEqual([]);
  });

  it("garde l'heure comparée d'un point de passage après une sortie faite", () => {
    const done = { on: "2027-01-16", note: "", report: { start: "07:00", times: { [decisionId(fileStamp, 1)]: { clock: "09:00", name: "Col fictif" }, haut: { clock: "10:00" } } } };
    const after = withAltitudes({ ...prepared(), done: done as never }, file, relief);
    expect(Object.keys(after.done!.report!.times!).sort()).toEqual([decisionId(reliefStamp, 1), "haut"].sort());
  });

  it("garde les zones des numéros de secours, qui ne dépendent que des positions", () => {
    const before = prepared();
    const withZonesKept = { ...before, prep: { ...before.prep!, rescue: { area: { key: areaKey(before), zones: ["france"] } } } } as typeof before;
    expect(zonesKept(withAltitudes(withZonesKept, file, relief))).toEqual(["france"]);
  });

  it("garde le rappel d'une sortie faite sur la même trace", () => {
    const other = { ...prepared(), id: "s2", status: "faite" as const, done: { on: "2026-01-10", note: "Partir plus tôt" } };
    expect(recall(withAltitudes(prepared(), file, relief), [other])).toHaveLength(1);
  });

  it("ne fait rien si la trace a changé ou a été retirée entre-temps", () => {
    const other = { ...prepared(), main: { ...main, text: file.replace("45.12", "45.13") } };
    expect(withAltitudes(other, file, relief)).toBe(other);
    const none = { ...prepared(), main: null };
    expect(withAltitudes(none, file, relief)).toBe(none);
    const same = prepared();
    expect(withAltitudes(same, file, file)).toBe(same);
  });
});
