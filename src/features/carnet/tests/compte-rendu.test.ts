import { afterEach, describe, expect, it, vi } from "vitest";
import { compareTimes } from "@/features/carnet/logique/compte-rendu";
import { writeCopy, readCopy } from "@/features/carnet/logique/copie";
import { agendaOf, writeGiven } from "@/features/carnet/logique/donner";
import { markDone, withReport } from "@/features/carnet/logique/gestes";
import { recall } from "@/features/carnet/logique/rappel";
import { startAgain } from "@/features/carnet/logique/repartir";
import { decisionId } from "@/features/preparation-sorties/logique/parcours/decisions";
import { horaireOf } from "@/features/preparation-sorties/logique/parcours/horaire";
import { trackStamp } from "@/features/preparation-sorties/logique/parcours/prep";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { buildProgramme, encodeProgramme, readProgramme } from "@/features/programme/logique/programme";
import { sortie } from "./sorties";

const upsert = vi.fn<(row: unknown) => Promise<{ error: null }>>(async () => ({ error: null }));
vi.mock("@/shared/supabase/supabase-browser-lazy", () => ({ loadSupabaseBrowserClient: async () => ({ from: () => ({ upsert }) }) }));
afterEach(() => upsert.mockClear());

/** Environ 4 km et 600 m de montée aller, puis le retour par le même chemin. */
const point = (lat: number, ele: number) => `<trkpt lat="${lat}" lon="6"><ele>${ele}</ele></trkpt>`;
const TRACK = `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${[
  point(45, 1000), point(45.009, 1150), point(45.018, 1300), point(45.027, 1450), point(45.036, 1600),
  point(45.027, 1450), point(45.018, 1300), point(45.009, 1150), point(45, 1000),
].join("")}</trkseg></trk></gpx>`;
const COL = decisionId(trackStamp(TRACK), 2);

const done = (patch: Partial<SavedOuting> = {}) =>
  sortie("faite", {
    title: "Pointe fictive",
    status: "faite",
    date: "2027-02-14",
    done: { on: "2027-02-14", note: "Neige dure." },
    main: { fileName: "fictive.gpx", text: TRACK, demo: false },
    checkpoints: [{ id: "c1", index: 2, name: "Col fictif", origin: "ajout" }],
    ...patch,
  });
const field = (outing: SavedOuting, key: string) => compareTimes(outing).fields.find((item) => item.key === key)!;
const minutes = (outing: SavedOuting) => {
  const read = horaireOf(outing);
  if (read.status !== "ok" || !read.schedule) throw new Error("horaire attendu");
  return read.schedule;
};
const clock = (total: number) => `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
const roundUp = (value: number) => Math.round(value / 5) * 5;

describe("lecture du compte rendu", () => {
  it("garde la note d'une ancienne sortie, sans compte rendu", () => {
    const read = readSavedOuting(done());
    expect(read?.done).toEqual({ on: "2027-02-14", note: "Neige dure." });
  });
  it("relit le compte rendu et écarte ce qui est abîmé, sans changer de version", () => {
    const raw = { ...done(), done: { on: "2027-02-14", note: "", report: { start: "07:00", decided: "n’importe quoi", snow: 4, times: { retour: { clock: "25:00" }, haut: { clock: "11:00" } }, remember: "Partir tôt." } } };
    const read = readSavedOuting(raw);
    expect(read?.version).toBe(1);
    expect(read?.done?.report).toEqual({ start: "07:00", times: { haut: { clock: "11:00" } }, remember: "Partir tôt." });
  });
  it("un champ vidé disparaît, et la note reste", () => {
    const first = withReport(done(), { start: "07:00", remember: "Partir tôt." });
    const second = withReport(first, { start: "" });
    expect(second.done).toEqual({ on: "2027-02-14", note: "Neige dure.", report: { remember: "Partir tôt." } });
    expect(withReport(second, { remember: "" }).done).toEqual({ on: "2027-02-14", note: "Neige dure." });
  });
  it("« Faite » redite garde le compte rendu", () => {
    const kept = withReport(done(), { incident: "Glissade sans suite." });
    expect(markDone({ ...kept, status: "preparation" }, "2027-02-15").done?.report).toEqual({ incident: "Glissade sans suite." });
  });
  it("deux écrans écrivent deux champs : les deux restent", () => {
    const base = done();
    const a = withReport(base, { start: "07:00", times: { haut: { clock: "11:00" } } });
    const b = withReport(base, { snow: "Regel en surface.", times: { retour: { clock: "14:00" } } });
    expect(mergeOutings(base, a, b, "2027-02-16T00:00:00Z").done?.report).toEqual({
      start: "07:00", snow: "Regel en surface.", times: { haut: { clock: "11:00" }, retour: { clock: "14:00" } },
    });
  });
});

describe("heures réelles face à l'estimation", () => {
  it("sans heure de départ réelle, rien n'est calculé", () => {
    const found = compareTimes(withReport(done(), { times: { retour: { clock: "14:00" } } }));
    expect(found.why).toContain("départ réelle");
    expect(found.fields.every((item) => !item.estimated && !item.gap)).toBe(true);
  });
  it("sans trace, rien n'est calculé", () => {
    const found = compareTimes(withReport(done({ main: null }), { start: "07:00", times: { retour: { clock: "14:00" } } }));
    expect(found.why).toContain("Pas de trace");
    expect(found.fields.every((item) => !item.gap)).toBe(true);
  });
  it("sans altitude, rien n'est calculé", () => {
    const flat = TRACK.replace(/<ele>\d+<\/ele>/g, "");
    expect(compareTimes(withReport(done({ main: { fileName: "f.gpx", text: flat, demo: false } }), { start: "07:00" })).why).toContain("horaire estimé");
  });
  it("sur plusieurs jours, rien n'est calculé", () => {
    const outing = done();
    const found = compareTimes(withReport({ ...outing, details: { ...outing.details, days: "2" } }, { start: "07:00", times: { retour: { clock: "14:00" } } }));
    expect(found.why).toContain("plusieurs jours");
    expect(found.fields.every((item) => !item.gap)).toBe(true);
  });
  it("avec une nuit en refuge, rien n'est calculé", () => {
    const outing = done();
    const prep = { ...outing.prep!, night: { ...outing.prep!.night, planned: true } };
    expect(compareTimes(withReport({ ...outing, prep }, { start: "07:00" })).why).toContain("nuit en refuge");
  });
  it("dit l'écart à la durée la plus longue, puis à la plus courte", () => {
    const schedule = minutes(done());
    const late = 420 + roundUp(schedule.totalMinutes) + 40;
    const after = field(withReport(done(), { start: "07:00", times: { retour: { clock: clock(late) } } }), "retour");
    expect(after.estimated).toMatch(/^Estimé/);
    expect(after.gap).toBe("40 min après la durée estimée.");
    const early = 420 + roundUp(schedule.lowTotalMinutes) - 30;
    expect(field(withReport(done(), { start: "07:00", times: { retour: { clock: clock(early) } } }), "retour").gap).toBe("30 min avant la durée estimée.");
  });
  it("avec deux durées, nomme la plus longue et la plus courte", () => {
    const ski = done({ rating: { activity: "ski", scale: "", grade: "", source: "", year: "" } });
    const schedule = minutes(ski);
    expect(roundUp(schedule.totalMinutes)).toBeGreaterThan(roundUp(schedule.lowTotalMinutes));
    const at = (value: number) => field(withReport(ski, { start: "07:00", times: { retour: { clock: clock(420 + value) } } }), "retour").gap;
    expect(at(roundUp(schedule.totalMinutes) + 60)).toBe("1 h après la durée la plus longue.");
    expect(at(roundUp(schedule.lowTotalMinutes) - 20)).toBe("20 min avant la durée la plus courte.");
    expect(at(roundUp(schedule.lowTotalMinutes))).toBe("Entre les deux durées estimées.");
  });
  it("compare le point haut et les points de passage", () => {
    const outing = withReport(done(), { start: "07:00", times: { haut: { clock: "23:00" }, [COL]: { name: "Col fictif", clock: "07:05" } } });
    expect(field(outing, "haut").gap).toContain("après");
    expect(field(outing, COL).label).toBe("Passage : Col fictif");
    expect(field(outing, COL).gap).toContain("avant");
  });
  it("passé minuit : rien sans « le lendemain », exact avec", () => {
    const night = withReport(done(), { start: "22:00", times: { retour: { clock: "08:00" } } });
    expect(field(night, "retour")).toMatchObject({ needsNextDay: true, gap: null });
    const said = field(withReport(night, { times: { retour: { clock: "08:00", nextDay: true } } }), "retour");
    const elapsed = 600;
    const late = elapsed - roundUp(minutes(done()).totalMinutes);
    expect(late).toBeGreaterThan(0);
    expect(said.gap).toContain("après la durée estimée");
  });
  it("au passage à l'heure d'été, l'écart n'est pas calculé", () => {
    const found = field(withReport(done({ done: { on: "2027-03-28", note: "" } }), { start: "01:00", times: { retour: { clock: "09:00" } } }), "retour");
    expect(found.gap).toBeNull();
    expect(found.note).toContain("Changement d’heure");
  });
  it("une heure notée sur une autre trace reste affichée, sans comparaison", () => {
    const found = field(withReport(done(), { start: "07:00", times: { "autre:3": { name: "Ancien col", clock: "09:00" } } }), "autre:3");
    expect(found).toMatchObject({ label: "Passage : Ancien col", clock: "09:00", gap: null });
  });
});

describe("ce que l'estimation ne peut pas comparer", () => {
  const timed = (patch: Parameters<typeof withReport>[1], outing = done()) =>
    withReport(outing, { start: "07:00", times: { haut: { clock: "09:00" }, retour: { clock: "09:30" }, [COL]: { name: "Col fictif", clock: "08:00" } }, ...patch });

  it("après un demi-tour : ni estimation ni écart au point haut et au retour, les passages restent", () => {
    const outing = timed({ decided: "demi-tour" });
    for (const key of ["haut", "retour"]) {
      expect(field(outing, key)).toMatchObject({ estimated: null, gap: null, note: "Demi-tour noté : l’estimation vaut pour la trace entière, elle n’est pas comparée ici." });
    }
    expect(field(outing, COL).gap).not.toBeNull();
  });
  it("après une sortie adaptée, de même", () => {
    const outing = timed({ decided: "adapte" });
    for (const key of ["haut", "retour"]) {
      expect(field(outing, key)).toMatchObject({ estimated: null, gap: null, note: "Sortie adaptée : l’estimation vaut pour la trace prévue, elle n’est pas comparée ici." });
    }
    expect(field(outing, COL).estimated).not.toBeNull();
  });
  it("suivie comme prévu : tout se compare", () => {
    expect(field(timed({ decided: "comme-prevu" }), "retour").gap).not.toBeNull();
  });
  it("dit en tête sur quoi vaut l'estimation, et les pauses notées ou non", () => {
    const head = "Les estimations valent pour la trace entière, avec les réglages actuels de la sortie.";
    expect(compareTimes(done()).notes).toEqual([head, "Estimation de marche seule, aucune pause notée : tes arrêts entrent dans l’écart."]);
    const paused = done({ timing: { ...done().timing, pause: "30" } });
    expect(compareTimes(paused).notes).toEqual([head, "Estimation avec 30 min de pauses notées, réparties au prorata de la marche. Aux passages intermédiaires, l’écart dépend aussi du moment de tes arrêts."]);
    expect(compareTimes(done({ main: null })).notes).toEqual([]);
  });
  it("en alpinisme, escalade et via ferrata, dit ce que l'horaire ne compte pas", () => {
    const said = "L’horaire ne compte ni l’assurage, ni l’encordement, ni les rappels, ni l’attente.";
    for (const activity of ["alpinisme", "escalade", "via-ferrata"] as const) {
      expect(compareTimes(done({ rating: { ...done().rating, activity } })).notes).toContain(said);
    }
    expect(compareTimes(done({ rating: { ...done().rating, activity: "ski" } })).notes).not.toContain(said);
  });
  it("nomme le point haut de la trace par son kilomètre et son altitude", () => {
    expect(field(done(), "haut").label).toMatch(/^Arrivée au point le plus haut de la trace \(km 4,0, 1\s?600\sm\)$/);
    expect(field(done({ main: null }), "haut").label).toBe("Arrivée au point le plus haut de la trace");
  });
  it("sans horaire, nomme aussi les pauses", () => {
    const outing = done({ timing: { ...done().timing, pause: "beaucoup" } });
    expect(compareTimes(outing).why).toBe("Pas d’horaire estimé pour cette trace (altitudes, vitesses ou pauses) : rien n’est comparé.");
  });
});

const full = () =>
  withReport(done(), {
    start: "06:35", times: { retour: { clock: "15:10" }, [COL]: { name: "PRIVE-col", clock: "09:00" } },
    snow: "PRIVE-neige", terrain: "PRIVE-terrain", weather: "PRIVE-meteo", incident: "PRIVE-incident", decided: "demi-tour", remember: "PRIVE-retenu",
  });
const PRIVATE = /PRIVE|demi-tour|"report"|06:35|15:10/;
const now = new Date("2027-03-01T09:00:00Z");

describe("où part le compte rendu", () => {
  it("pas dans le fichier donné à quelqu'un", () => {
    expect(writeGiven(full(), "neuf", now).text).not.toMatch(PRIVATE);
  });
  it("pas dans le lien de programme", () => {
    const hash = encodeProgramme(buildProgramme(full(), { madeAt: 1, back: { day: "", time: "" }, contact: { name: "", phone: "" }, withPeople: true, withKit: true }));
    expect(JSON.stringify(readProgramme(hash))).not.toMatch(PRIVATE);
  });
  it("pas dans l'agenda", () => {
    const outing = { ...full(), status: "preparation" as const };
    expect(JSON.stringify(agendaOf(outing, "2027-01-01", "https://example.org"))).not.toMatch(PRIVATE);
  });
  it("dans la copie de toutes les sorties, et il revient à la reprise", () => {
    const read = readCopy(writeCopy([full()], now).text);
    expect(read.status === "ok" && read.outings[0].done?.report).toEqual(full().done?.report);
  });
  it("dans la copie du compte, comme la note (comportement constaté, non modifié)", async () => {
    const { saveAccountOuting } = await import("@/features/comptes/donnees/account-outings");
    await saveAccountOuting(full());
    expect(JSON.stringify(upsert.mock.calls[0][0])).toContain("PRIVE-incident");
  });
  it("ne suit pas « Repartir de cette sortie »", () => {
    expect(JSON.stringify(startAgain(full(), "neuf", now))).not.toMatch(PRIVATE);
  });
});

describe("ce qui a été retenu", () => {
  const old = () => withReport(done(), { remember: "Partir plus tôt." });
  const words = (outing: SavedOuting, all: SavedOuting[]) => recall(outing, all).map((item) => [item.title, item.on, item.text]);

  it("suit « Repartir de cette sortie », même sans trace", () => {
    const source = withReport(done({ main: null }), { remember: "Partir plus tôt." });
    const next = startAgain(source, "neuf", now);
    expect(readSavedOuting(next)?.from).toBe("faite");
    expect(words(next, [source, next])).toEqual([["Pointe fictive", "2027-02-14", "Partir plus tôt."]]);
  });
  it("suit la même trace, et elle seule", () => {
    const next = sortie("neuf", { main: { fileName: "autre-nom.gpx", text: TRACK, demo: false } });
    expect(words(next, [old(), next])).toHaveLength(1);
    const other = sortie("autre", { main: { fileName: "f.gpx", text: TRACK.replace("1600", "1700"), demo: false } });
    expect(words(other, [old(), other])).toEqual([]);
  });
  it("à défaut, rappelle la note", () => {
    const next = startAgain(done(), "neuf", now);
    expect(words(next, [done(), next])[0][2]).toBe("Neige dure.");
  });
  it("ne rappelle rien d'une sortie dite finalement pas faite, ni sur une sortie faite", () => {
    const next = startAgain(old(), "neuf", now);
    expect(recall(next, [{ ...old(), status: "preparation" }, next])).toEqual([]);
    expect(recall({ ...next, status: "faite" }, [old(), next])).toEqual([]);
  });
});
