import { describe, expect, it } from "vitest";
import { mergeOutings, sameValue } from "@/features/preparation-sorties/logique/sortie/merge";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { checkStep, newDraft, withContent, withPlace, withTrack, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import { basisOf, stepSignature, type PrepPlace, type TerrainNote } from "@/features/preparation-sorties/logique/parcours/prep";

const ecrins: PrepPlace = { kind: "massif", name: "Écrins", where: "France", lat: 44.92, lng: 6.33, zoom: 10.8, source: "alpisafe", url: null };
const vanoise: PrepPlace = { ...ecrins, name: "Vanoise", lat: 45.38, lng: 6.83 };
const AT = "2027-01-01T10:00:00.000Z";
const base = newDraft(ecrins, new Date("2026-12-23T10:00:00Z"), "s1");
const merge = (mine: SavedOuting, stored: SavedOuting, from: SavedOuting = base) => mergeOutings(from, mine, stored, AT);
const note = (id: string, text: string): TerrainNote => ({ id, kind: "terrain", text, observedOn: "", area: "", source: "", addedOn: "", signs: [] });
const withNotes = (from: SavedOuting, ...terrain: TerrainNote[]) => withContent(from, "conditions", { prep: { terrain } });
const item = (label: string, done = false) => ({ label, done });
const main = (fileName: string) => ({ fileName, demo: false, text: `<gpx version="1.1"><trk><trkseg><trkpt lat="45.1" lon="6.2"/></trkseg></trk><name>${fileName}</name></gpx>` });

describe("égalité de valeurs", () => {
  it("ignore l'ordre des clés et ce qui vaut undefined", () => {
    expect(sameValue({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2, d: undefined }], a: 1 })).toBe(true);
    expect(sameValue([1, 2], [2, 1])).toBe(false);
    expect(sameValue(null, {})).toBe(false);
  });
});

describe("fusion à trois voies", () => {
  it("garde le jour fait et la note écrits ailleurs, comme ceux écrits ici", () => {
    const done = { on: "2027-01-01", note: "Note du carnet" };
    const mine = { ...base, title: "Renommée ici" };
    expect(merge(mine, { ...base, status: "faite", done })).toMatchObject({ title: "Renommée ici", status: "faite", done });
    expect(merge({ ...base, done }, { ...base, title: "Ailleurs" })).toMatchObject({ title: "Ailleurs", done });
  });

  it("garde la mienne quand personne n'a écrit entre-temps, avec une date neuve", () => {
    const mine = { ...base, title: "" };
    expect(merge(mine, base)).toEqual({ ...mine, savedAt: AT });
  });

  it("champ par champ : ce que je n'ai pas changé vient du stockage, sinon le mien", () => {
    const mine = { ...base, title: "À moi", details: { ...base.details, days: "2" }, timing: { ...base.timing, start: "07:00" } };
    const stored = {
      ...base, title: "Ailleurs", status: "annulee" as const,
      details: { ...base.details, area: "Vallon" }, timing: { ...base.timing, pause: "30" }, planB: { ...base.planB, limit: "11:00" },
    };
    const out = merge(mine, stored);
    expect([out.title, out.status, out.details.days, out.details.area, out.timing.start, out.timing.pause, out.planB.limit])
      .toEqual(["À moi", "annulee", "2", "Vallon", "07:00", "30", "11:00"]);
    expect(out.savedAt).toBe(AT);
  });

  it("descend dans prep : accès d'un côté, note météo et repli de l'autre", () => {
    const mine = withContent(base, "organisation", { prep: { access: "Car du matin" } });
    const stored = withContent(withContent(base, "repli", { prep: { triggers: "Vent fort" } }), "meteo", { prep: { weather: { read: null, note: "Le col" } } });
    const out = merge(mine, stored);
    expect([out.prep!.access, out.prep!.triggers, out.prep!.weather.note]).toEqual(["Car du matin", "Vent fort", "Le col"]);
  });

  it("remplace les listes en entier", () => {
    const from = { ...base, details: { ...base.details, participants: ["Camille"] }, pack: [] };
    const mine = { ...from, details: { ...from.details, participants: ["Camille", "Sacha"] } };
    const stored = { ...from, details: { ...from.details, participants: [] }, title: "x" };
    expect(merge(mine, stored, from).details.participants).toEqual(["Camille", "Sacha"]);
    expect(merge({ ...from, title: "y" }, stored, from).details.participants).toEqual([]);
  });

  it("fusionne la checklist par libellé, une suppression restant faite", () => {
    const from = { ...base, checklist: [item("Corde"), item("Casque"), item("Gants")] };
    const mine = { ...from, checklist: [item("Corde", true), item("Gants"), item("Frontale")] };
    const stored = { ...from, checklist: [item("Corde"), item("Casque", true), item("Sonde")] };
    expect(merge(mine, stored, from).checklist).toEqual([item("Corde", true), item("Sonde"), item("Frontale")]);
  });

  it("fusionne les retours de terrain par identifiant, une suppression restant faite", () => {
    const from = withNotes(base, note("a", "A"), note("b", "B"));
    const mine = withNotes(from, note("a", "A corrigé"), note("b", "B"), note("c", "C"));
    const stored = withNotes(from, note("a", "A"), note("d", "D"));
    expect(merge(mine, stored, from).prep!.terrain.map((n) => n.text)).toEqual(["A corrigé", "D", "C"]);
  });

  it("garde date et période exclusives", () => {
    const mine = withWhen(base, { period: { from: "2027-01-02", to: "2027-01-05" } });
    const stored = withWhen(base, { date: "2027-02-01" });
    const out = merge(mine, stored);
    expect([out.details.date, out.prep!.period]).toEqual(["", { from: "2027-01-02", to: "2027-01-05" }]);
  });

  it("garde le tracé et ce qui désigne ses points d'un même côté", () => {
    const from = withTrack(base, main("a.gpx"), ecrins);
    const stored = withTrack(from, main("b.gpx"), ecrins);
    const mine = { ...from, checkpoints: [{ id: "c1", index: 0, name: "Col", origin: "ajout" as const }], nights: ["c1"], title: "Notes" };
    const out = merge(mine, stored, from);
    expect(out.main!.fileName).toBe("b.gpx");
    expect([out.checkpoints, out.nights]).toEqual([[], []]);
    expect(out.title).toBe("Notes");
    expect(merge(stored, mine, from).main!.fileName).toBe("b.gpx");
  });

  it("retire une coche dont le contenu a changé de l'autre côté, garde celle qui vaut encore", () => {
    const from = withContent(base, "repli", { prep: { triggers: "Vent" } });
    const mine = checkStep(from, "repli", 1000);
    const changed = withContent(from, "repli", { prep: { triggers: "Orage" } });
    const out = merge(mine, changed, from);
    expect(out.prep!.triggers).toBe("Orage");
    expect([out.prep!.checked.repli, out.prep!.checkedFor.repli]).toEqual([undefined, undefined]);
    const kept = merge(mine, { ...from, title: "x" }, from);
    expect(kept.prep!.checked.repli).toBe(1000);
    expect(kept.prep!.checkedFor.repli).toBe(stepSignature(kept, "repli"));
  });

  it("garde la base d'une étape écrite pour l'ancien lieu : elle reste à revoir", () => {
    const mine = withPlace(base, vanoise);
    const stored = withContent(base, "organisation", { prep: { access: "Car" } });
    const out = merge(mine, stored);
    expect(out.prep!.place!.name).toBe("Vanoise");
    expect(out.prep!.basis.organisation).toEqual(basisOf(base));
  });

  it("sortie ouverte sans préparation : la version stockée sans prep reste lisible", () => {
    const old = { ...base, prep: null, main: main("a.gpx") };
    expect(merge({ ...old, title: "x" }, { ...old, status: "annulee" }, old).prep).toBeNull();
    const opened = { ...old, prep: base.prep };
    expect(merge(opened, { ...old, title: "Carte" }, old)).toMatchObject({ title: "Carte", prep: { place: ecrins } });
  });

  it("garde les contrôles DVA des seuls participants retenus", () => {
    const from = { ...base, details: { ...base.details, participants: ["Camille"] } };
    const mine = { ...from, details: { ...from.details, checks: { Camille: { dva: "declare" as const } } } };
    const stored = { ...from, details: { ...from.details, participants: [] } };
    expect(merge(mine, stored, from).details.checks).toEqual({});
  });
});

describe("matériel saisi dans deux fenêtres", () => {
  const from = {
    ...base,
    details: { ...base.details, participants: ["Sam", "Alix"], checks: { Sam: { dva: "declare" as const }, Alix: { pelle: "declare" as const } } },
    pack: [{ name: "Corde", weight: null, count: 1 }, { name: "Gourde", weight: null, count: 1 }],
  };
  const declared = (checks: typeof from.details.checks | Record<string, Record<string, string>>) => ({ ...from, details: { ...from.details, checks } as typeof from.details });

  it("fusionne les déclarations par personne et par pièce", () => {
    const stored = declared({ Sam: { dva: "non-fait" }, Alix: { pelle: "declare" } });
    const mine = declared({ Sam: { dva: "declare" }, Alix: { pelle: "declare", sonde: "non-fait" } });
    expect(merge(mine, stored, from).details.checks).toEqual({ Sam: { dva: "non-fait" }, Alix: { pelle: "declare", sonde: "non-fait" } });
  });

  it("garde une déclaration effacée et une personne retirée", () => {
    const stored = declared({ Alix: { pelle: "declare" } });
    const mine = declared({ Sam: { dva: "declare" }, Alix: { pelle: "declare", dva: "declare" } });
    expect(merge(mine, stored, from).details.checks).toEqual({ Alix: { pelle: "declare", dva: "declare" } });
    const gone = { ...from, details: { ...from.details, participants: ["Sam"], checks: { Sam: { dva: "declare" as const } } } };
    expect(merge(mine, gone, from).details.checks).toEqual({ Sam: { dva: "declare" } });
  });

  it("fusionne le sac par ligne, une suppression restant faite", () => {
    const stored = { ...from, pack: [{ name: "Corde", weight: null, count: 2 }, { name: "Gants", weight: null, count: 1 }] };
    const mine = { ...from, pack: [...from.pack, { name: "Frontale", weight: null, count: 1 }] };
    expect(merge(mine, stored, from).pack.map((line) => [line.name, line.count])).toEqual([["Corde", 2], ["Gants", 1], ["Frontale", 1]]);
  });
});
