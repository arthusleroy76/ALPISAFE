import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { confirmStep, newDraft, withContent, withTrack, withoutTrack, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import {
  decisionId, readDecisions, removePoint, setTurnaround, viewDecisions, withDecision, withoutDecision,
} from "@/features/preparation-sorties/logique/parcours/decisions";
import { clockChange, homeTimes, horaireOf, returnHome } from "@/features/preparation-sorties/logique/parcours/horaire";
import { fingerprint as trackKey, readPrep, stepSignature, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { daylight } from "@/features/preparation-sorties/logique/sortie/soleil";
import { checkTurnaround } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { addCheckpoint } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

const place: PrepPlace = { kind: "gpx", name: "Fixture", where: "", lat: 45, lng: 6, zoom: 12, source: "gpx", url: null };
const now = new Date(2026, 11, 29, 9, 0);
const gpx = readFileSync("tests/fixtures/montee-fictive.gpx", "utf8");
const flat = '<gpx version="1.1"><trk><trkseg><trkpt lat="45.1" lon="6.2"/><trkpt lat="45.2" lon="6.3"/></trkseg></trk></gpx>';

function outing(text = gpx, start = "07:00"): SavedOuting {
  const draft = withTrack(newDraft(place, now, "s1"), { fileName: "f.gpx", text, demo: false }, place);
  return withContent(draft, "organisation", { timing: { start } });
}
function ready(source: SavedOuting) {
  const found = horaireOf(source);
  if (found.status !== "ok") throw new Error(found.status);
  return found;
}
/** Une sortie avec un point « Col » au km 2, choisi comme point de décision. */
function withCol(limit = "", watch = "Le vent") {
  const base = outing();
  const { samples } = ready(base);
  const index = samples.findIndex((sample) => sample.d >= 2000);
  const pointed = { ...base, checkpoints: addCheckpoint([], samples, index, "Col") };
  const id = decisionId(trackKey(gpx), index);
  const decided = withDecision(pointed, id, { name: "Col", index, track: trackKey(gpx), km: samples[index].d / 1000 }, { limit, watch });
  return { outing: decided, id, index };
}
const view = (source: SavedOuting) => {
  const found = horaireOf(source);
  const rows = found.status === "ok" ? found.rows : null;
  return viewDecisions(readDecisions(source.prep?.decisions), rows, source.main ? trackKey(source.main.text) : "", source.planB);
};
function line(source: SavedOuting, part: "toCheck" | "filled", id: string) {
  const found = buildReview(source, now)[part].find((item) => item.id === id);
  return found && `${found.title} ${found.text}`;
}

describe("lecture des décisions", () => {
  it("écarte ce qui est abîmé, sans rien inventer", () => {
    expect(readDecisions(undefined)).toEqual({});
    expect(readDecisions([1, 2])).toEqual({});
    expect(readDecisions({ a: 3, b: { name: "Col", index: -1, track: "x" }, c: { name: "Col", index: 2, track: "x", km: "y", limit: "25:00", watch: 4 } }))
      .toEqual({ c: { name: "Col", index: 2, track: "x", km: 0, limit: "", watch: "", otherwise: "" } });
  });

  it("garde décisions et trajet à la relecture, et n'ajoute rien à une ancienne préparation", () => {
    const { outing: kept } = withCol("10:00");
    const again = readSavedOuting(JSON.parse(JSON.stringify(withContent(kept, "repli", { prep: { travel: "90" } }))))!;
    expect(again.prep?.travel).toBe("90");
    expect(Object.keys(readDecisions(again.prep?.decisions))).toHaveLength(1);
    expect(readPrep({})).not.toHaveProperty("travel");
    expect(readPrep({})).not.toHaveProperty("decisions");
  });

  it("ne change pas l'empreinte « Repli » d'une sortie sans décision, et la change avec une", () => {
    const base = withContent(outing(), "repli", { planB: { limit: "11:00" } });
    expect(stepSignature(withContent(base, "repli", { prep: { travel: "30" } }), "repli")).toBe(stepSignature(base, "repli"));
    expect(stepSignature(withCol().outing, "repli")).not.toBe(stepSignature(outing(), "repli"));
  });
});

describe("points de décision", () => {
  it("relie la décision à son point, et le demi-tour n'y figure qu'une fois, avec son heure à lui", () => {
    const { outing: kept, id } = withCol("10:00");
    const promoted = setTurnaround(kept, "ajout-1", ready(kept).rows);
    expect(promoted.planB).toMatchObject({ checkpoint: "ajout-1", limit: "10:00" });
    const found = view(promoted);
    expect(found.turnaround).toMatchObject({ id, limit: "10:00" });
    expect(found.points).toEqual([]);
    expect(found.orphans).toEqual([]);
  });

  it("ne remplace pas une heure limite déjà posée en choisissant le demi-tour", () => {
    const { outing: kept } = withCol("10:00");
    const posed = withContent(kept, "repli", { planB: { limit: "09:00" } });
    expect(setTurnaround(posed, "ajout-1", ready(posed).rows).planB.limit).toBe("09:00");
  });

  it("garde lisible la décision d'un point retiré, même si son identifiant resservit ailleurs", () => {
    const { outing: kept } = withCol("10:00");
    const removed = removePoint(kept, "ajout-1");
    expect(removed.checkpoints).toEqual([]);
    expect(view(removed).orphans).toMatchObject([{ name: "Col", limit: "10:00", watch: "Le vent" }]);
    const again = { ...removed, checkpoints: addCheckpoint([], ready(removed).samples, 1, "Autre") };
    expect(view(again).points).toEqual([]);
    expect(view(again).orphans).toHaveLength(1);
  });

  it("au retrait du point de demi-tour, garde son heure avec la décision et ne la reporte sur aucun autre point", () => {
    const { outing: kept } = withCol("");
    const posed = setTurnaround(withContent(kept, "repli", { planB: { limit: "09:30" } }), "ajout-1", ready(kept).rows);
    const removed = removePoint(posed, "ajout-1");
    expect(removed.planB).toMatchObject({ checkpoint: "", limit: "" });
    expect(view(removed).orphans).toMatchObject([{ name: "Col", limit: "09:30" }]);
  });

  it("garde la décision quand la trace change ou disparaît", () => {
    const { outing: kept } = withCol("10:00");
    const other = withTrack(kept, { fileName: "g.gpx", text: flat, demo: false }, place);
    expect(view(other).orphans).toMatchObject([{ name: "Col", watch: "Le vent" }]);
    expect(view(withoutTrack(kept)).orphans).toHaveLength(1);
  });

  it("se supprime à la demande", () => {
    const { outing: kept, id } = withCol();
    expect(withoutDecision(kept, id).prep).not.toHaveProperty("decisions");
  });
});

describe("deux écrans", () => {
  const two = () => {
    const { outing: first, id } = withCol("10:00");
    const otherId = decisionId(trackKey(gpx), 1);
    const base = withDecision(first, otherId, { name: "Bas", index: 1, track: trackKey(gpx), km: 0.1 }, { watch: "La neige" });
    return { base, id, otherId };
  };

  it("fusionne point par point", () => {
    const { base, id, otherId } = two();
    const mine = withDecision(base, id, null, { otherwise: "Demi-tour" });
    const stored = withDecision(base, otherId, null, { otherwise: "Autre voie" });
    const merged = readDecisions(mergeOutings(base, mine, stored, "2026-12-29T10:00:00.000Z").prep?.decisions);
    expect(merged[id].otherwise).toBe("Demi-tour");
    expect(merged[otherId].otherwise).toBe("Autre voie");
  });

  it("ne fait revenir aucune des deux décisions effacées chacune de son côté", () => {
    const { base, id, otherId } = two();
    const merged = mergeOutings(base, withoutDecision(base, id), withoutDecision(base, otherId), "2026-12-29T10:00:00.000Z");
    expect(merged.prep).not.toHaveProperty("decisions");
  });
});

describe("calculs de l'horaire", () => {
  it("dit ce qui manque", () => {
    expect(horaireOf(newDraft(place, now, "a")).status).toBe("no-track");
    expect(horaireOf(outing("pas un gpx")).status).toBe("unreadable");
    expect(horaireOf(outing(flat)).status).toBe("no-elevation");
  });

  it("ne donne aucune heure de passage sur plusieurs jours", () => {
    const several = withContent(outing(), "repli", { details: { days: "3" } });
    expect(ready(several).start).toBe("");
    expect(ready(several).arrival).toBeNull();
  });

  it("compte le trajet avant le départ et après l'arrivée", () => {
    expect(homeTimes("07:00", "90", { low: 180, high: 200 })).toEqual({ leave: { clock: "5 h 30", dayBefore: false }, back: { text: "entre 11 h 30 et 11 h 50", nextDays: 0 } });
    expect(homeTimes("00:30", "60", null)).toEqual({ leave: { clock: "23 h 30", dayBefore: true }, back: null });
    expect(homeTimes("23:00", "30", { low: 120, high: 120 })?.back).toEqual({ text: "vers 1 h 30", nextDays: 1 });
    expect(homeTimes("07:00", "", null)).toBeNull();
    expect(homeTimes("07:00", "9999", null)).toBeNull();
    expect(homeTimes("", "60", null)).toBeNull();
  });

  it("repère un changement d'heure pendant la sortie", () => {
    expect(clockChange("2027-03-27", "23:00", 300)).toBe(true);
    expect(clockChange("2027-10-31", "01:00", 180)).toBe(true);
    expect(clockChange("2027-03-28", "07:00", 300)).toBe(false);
    expect(clockChange("2027-03-20", "23:00", 300)).toBe(false);
    expect(clockChange("", "23:00", 300)).toBe(false);
  });
});

describe("relire", () => {
  it("écrit l'arrivée « estimé » avec sa règle, sans rien pour une sortie sans départ", () => {
    expect(line(outing(), "filled", "arrivee")).toMatch(/^.*(vers|entre) .* \(estimé\)\..*Règle/);
    expect(line(outing(gpx, ""), "filled", "arrivee")).toBeUndefined();
  });

  it("met à vérifier une heure limite que l'estimation la plus longue dépasse, et ne dit rien sinon", () => {
    const { outing: late, id } = withCol("07:10");
    expect(line(late, "toCheck", `limite-${id}`)).toContain("Col");
    const { outing: early } = withCol("15:00");
    expect(line(early, "toCheck", `limite-${id}`)).toBeUndefined();
    expect(line(early, "filled", `point-${id}`)).toContain("15 h 00");
    expect(line(early, "filled", `point-${id}`)).toContain("Le vent");
  });

  it("signale une décision sans point, et le retour à la maison", () => {
    const { outing: kept, id } = withCol("10:00");
    expect(line(removePoint(kept, "ajout-1"), "toCheck", `sans-point-${id}`)).toContain("Col");
    const home = withContent(kept, "repli", { prep: { travel: "60" } });
    expect(line(home, "filled", "maison")).toContain("6 h 00");
  });

  it("dit qu'une sortie de plusieurs jours n'a pas d'arrivée estimée", () => {
    const several = withWhen(withContent(outing(), "repli", { details: { days: "2" } }), { date: "2027-01-05" });
    expect(line(several, "toCheck", "arrivee")).toContain("Sortie de 2 jours");
  });
});

const trace = (points: [number, number][]) => `<gpx version="1.1"><trk><trkseg>${points.map(([lat, ele]) => `<trkpt lat="${lat}" lon="6"><ele>${ele}</ele></trkpt>`).join("")}</trkseg></trk></gpx>`;
const loop = trace([[45, 1000], [45.009, 1400], [45.001, 1050]]);
const hut = trace([[45, 1000], [45.009, 1300], [45.001, 1150]]);

describe("limite avant le départ", () => {
  it("ne se dit qu'au-delà de dix-huit heures d'écart", () => {
    expect(checkTurnaround("15:00", "02:00", 900)).toEqual({ status: "late" });
    expect(checkTurnaround("16:00", "03:00", 900)).toEqual({ status: "late" });
    expect(checkTurnaround("15:00", "02:00", 60)).toEqual({ status: "nothing" });
    expect(checkTurnaround("07:00", "08:00", 60)).toEqual({ status: "before-start" });
  });
});

describe("retour à la maison", () => {
  const home = (source: SavedOuting) => returnHome(ready(source), source);

  it("ne se calcule que si la trace finit près de son départ, en distance et en altitude", () => {
    expect(home(outing(loop)).walk).not.toBeNull();
    for (const text of [gpx, hut]) expect(home(outing(text))).toEqual({ walk: null, why: "Retour à la maison non calculé : la trace ne finit pas près de son départ (distance ou altitude)." });
  });

  it("n'est pas donné le jour même quand une nuit en refuge est notée, et dit pourquoi", () => {
    const night = withContent(outing(loop), "organisation", { prep: { night: { planned: true, hut: "Refuge fictif", booking: "a-faire", bookedFor: "", bookedHut: "" } } });
    expect(home(night).walk).toBeNull();
    expect(home(night).why).toContain("nuit en refuge");
    const read = line(withContent(night, "repli", { prep: { travel: "60" } }), "filled", "maison");
    expect(read).toContain("nuit en refuge");
    expect(read).not.toContain("Retour à la maison estimé");
  });

  it("dit près de l'arrivée que le retour depuis la fin de la trace n'est pas compté", () => {
    expect(line(outing(), "filled", "arrivee")).toContain("le retour depuis sa fin n’est pas compté");
    expect(line(outing(loop), "filled", "arrivee")).not.toContain("le retour depuis sa fin");
  });
});

describe("changer de point de demi-tour", () => {
  it("laisse chaque heure à son point", () => {
    const { outing: kept, id } = withCol("");
    const rows = ready(kept).rows;
    const atCol = withContent(setTurnaround(kept, "ajout-1", rows), "repli", { planB: { limit: "10:00" } });
    const atEnd = setTurnaround(atCol, "arrivee", rows);
    expect(atEnd.planB).toMatchObject({ checkpoint: "arrivee", limit: "" });
    expect(readDecisions(atEnd.prep?.decisions)[id].limit).toBe("10:00");
    const back = setTurnaround(withContent(atEnd, "repli", { planB: { limit: "11:00" } }), "ajout-1", rows);
    expect(back.planB.limit).toBe("10:00");
    expect(view(back).points.map((point) => point.limit)).toEqual(["11:00"]);
    const none = setTurnaround(back, "", rows);
    expect(none.planB).toMatchObject({ checkpoint: "", limit: "" });
    expect(readDecisions(none.prep?.decisions)[id].limit).toBe("10:00");
  });

  it("sur une sortie jamais ouverte dans le parcours, délie le point retiré et garde l'heure à l'écran", () => {
    const { outing: kept } = withCol("");
    const bare = { ...kept, prep: null, planB: { checkpoint: "ajout-1", limit: "09:30", note: "" } };
    const removed = removePoint(bare, "ajout-1");
    expect(removed.planB).toMatchObject({ checkpoint: "", limit: "09:30" });
    expect(removed.prep).toBeNull();
  });
});

describe("deux écrans sur le même point", () => {
  it("fusionne champ par champ", () => {
    const { outing: base, id } = withCol("10:00");
    const merged = mergeOutings(base, withDecision(base, id, null, { otherwise: "Demi-tour" }), withDecision(base, id, null, { watch: "La neige" }), "2026-12-29T10:00:00.000Z");
    expect(readDecisions(merged.prep?.decisions)[id]).toMatchObject({ otherwise: "Demi-tour", watch: "La neige", limit: "10:00" });
  });
});

describe("relire, suite", () => {
  it("ne calcule pas l'horaire quand on ne le demande pas", () => {
    const { outing: kept } = withCol("07:10");
    const found = buildReview(kept, now, false);
    expect([...found.toCheck, ...found.filled].map((item) => item.id).filter((id) => /arrivee|limite-|point-/.test(id))).toEqual([]);
  });

  it("dit que les heures limites ne sont pas comparées sans heure de départ", () => {
    const { outing: kept } = withCol("07:10");
    const unstarted = withContent(kept, "organisation", { timing: { start: "" } });
    expect(line(unstarted, "toCheck", "limites")).toContain("Sans heure de départ");
  });

  it("supporte une date abîmée", () => {
    const { outing: kept } = withCol("07:10");
    const broken = { ...kept, details: { ...kept.details, date: "2026-13-45" } };
    expect(() => buildReview(broken, now)).not.toThrow();
  });
});

describe("à revoir", () => {
  const repli = (source: SavedOuting) => prepStates(source).repli;
  const dated = () => {
    const { outing: kept, id } = withCol("");
    return withDecision(withContent(withWhen(kept, { date: "2027-01-05" }), "repli", {}), id, null, { watch: "La neige" });
  };

  it("après un changement de date", () => {
    const moved = withWhen(withContent(dated(), "repli", {}), { date: "2027-01-12" });
    expect(repli(moved).state).toBe("a-revoir");
    expect(repli(confirmStep(moved, "repli")).state).not.toBe("a-revoir");
  });

  it("après un changement de trace", () => {
    const changed = withTrack(withContent(dated(), "repli", {}), { fileName: "g.gpx", text: loop, demo: false }, place);
    expect(repli(changed).reasons.join(" ")).toContain("trace");
    expect(repli(confirmStep(changed, "repli")).state).not.toBe("a-revoir");
  });
});

describe("départ après le crépuscule", () => {
  it("le dit, sans comparer l'arrivée du lendemain au soir de la veille", () => {
    const { warnings } = daylight("2027-01-05", [{ point: { name: "Arrivée", lat: 45.9, lon: 6.8 }, start: "23:00", low: 600, high: 600 }]);
    expect(warnings).toEqual([expect.stringMatching(/^Départ noté après la fin du crépuscule civil \(17 h \d\d\)\.$/)]);
  });
});
