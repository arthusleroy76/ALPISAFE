import { describe, expect, it, vi } from "vitest";
import { readCopy, writeCopy } from "@/features/carnet/logique/copie";
import { agendaOf, writeGiven } from "@/features/carnet/logique/donner";
import { startAgain } from "@/features/carnet/logique/repartir";
import { saveAccountOuting } from "@/features/comptes/donnees/account-outings";
import { facing } from "@/features/preparation-sorties/logique/groupe/facing";
import { facingReview } from "@/features/preparation-sorties/logique/groupe/gaps";
import { groupField, notesOf, withPerson } from "@/features/preparation-sorties/logique/groupe/group";
import { newDraft, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { trackKey, withRelief, type TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { keepPrivate, withoutPrivate } from "@/features/preparation-sorties/logique/sortie/on-device";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { sheetFromSaved } from "@/features/preparation-sorties/logique/sortie/sheet-from-saved";
import { buildProgramme, encodeProgramme, programmeText } from "@/features/programme/logique/programme";
import { parseGpx } from "@/shared/gpx/parse";
import { frGroupe } from "@/shared/i18n/fr-groupe";

const sent = vi.hoisted(() => [] as unknown[]);
vi.mock("@/shared/supabase/supabase-browser-lazy", () => ({
  loadSupabaseBrowserClient: async () => ({ from: () => ({ upsert: async (row: unknown) => (sent.push(row), { error: null }) }) }),
}));

const place: PrepPlace = { kind: "gpx", name: "Trace fictive", where: "", lat: 45.9, lng: 6.9, zoom: 12, source: "gpx", url: null };
const now = new Date(2026, 11, 23, 15, 0);
const gpx = `<gpx version="1.1" creator="fictif" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${[1000, 1600, 2400].map((ele, i) => `<trkpt lat="${45.9 + i / 100}" lon="6.9"><ele>${ele}</ele></trkpt>`).join("")}</trkseg></trk></gpx>`;
const main = { fileName: "f.gpx", text: gpx, demo: false };
const track = parseGpx(gpx);
const NAMES = ["Alex", "Camille", "Sacha"];

const draft = (names = NAMES): SavedOuting => {
  const base = newDraft(place, now, "s1");
  return { ...base, main, rating: { activity: "alpinisme", scale: "cas-montagne", grade: "PD", source: "", year: "" }, details: { ...base.details, date: "2027-01-05", participants: names } };
};
/** Des valeurs qu'aucune autre partie de la sortie ne porte : les retrouver dehors serait une fuite. */
const noted = () => withPerson(withPerson(draft(), "Alex", { climbM: 4321, altitudeM: 5432, scale: "cas-montagne", grade: "Sentinelle", dva: "fait", roles: ["alerte"] }), "Camille", { rope: "jamais" });
const leaks = (value: string) => ["4321", "5432", "Sentinelle", "jamais", '"group"'].filter((found) => value.includes(found));

const relief = (patch: Partial<TrackTerrain> = {}): TrackTerrain => ({
  track: trackKey(gpx), readAt: now.getTime(),
  slopes: { status: "ok", stepM: 20, resolutionM: 13, unreadM: 0, total: 1, steepM: 200, portions: [{ fromM: 200, toM: 400, lowM: 2100, highM: 2200, maxSlope: 37, aspects: ["N"] }] },
  glaciers: { asked: ["ign"], failed: [], truncated: false, border: [], uncovered: [], uncoveredM: 0, uncoveredTotal: 0, crossed: [{ fromM: 500, toM: 900, name: "Glacier fictif", source: "ign", year: 2024 }], crossedTotal: 1 },
  bulletin: null, ...patch,
});
/** Une trace copiée de camptocamp, avec les cotations de sa fiche. */
const fromC2c = (grades: [string, string][]) => `<gpx version="1.1" creator="AlpiSafe" xmlns:alpisafe="https://alpisafe.fr/gpx/1"><metadata><link href="https://www.camptocamp.org/routes/1"/><extensions><alpisafe:origin source="c2c" id="1" name="Course fictive" pageUrl="https://www.camptocamp.org/routes/1" licenceName="CC-BY-SA-3.0" licenceUrl="https://creativecommons.org/licenses/by-sa/3.0/" attributionUrl="https://www.camptocamp.org/routes/history/1/fr" modified="2025-10-02" copied="2026-12-20" cut="false" gaps="false">${grades.map(([scale, value]) => `<alpisafe:grade scale="${scale}" value="${value}"/>`).join("")}</alpisafe:origin></extensions></metadata><trk><trkseg><trkpt lat="45.9" lon="6.9"><ele>1000</ele></trkpt><trkpt lat="45.91" lon="6.9"><ele>2400</ele></trkpt></trkseg></trk></gpx>`;
const doing = (activity: SavedOuting["rating"]["activity"], patch: Partial<SavedOuting["rating"]> = {}): SavedOuting => ({ ...draft(), rating: { activity, scale: "", grade: "", source: "", year: "", ...patch } });
const noGlacier = relief({ glaciers: { ...relief().glaciers, crossed: [], crossedTotal: 0 } });
const rowsOf = (outing: SavedOuting) => Object.fromEntries(facing(outing, outing.main ? parseGpx(outing.main.text) : null).map((row) => [row.id, row]));
const said = (outing: SavedOuting) => facing(outing, track).flatMap((row) => [row.course, row.missing, ...row.noted]).filter(Boolean).join(" ");

describe("ce qui est noté sur chaque personne", () => {
  it("se lit avec défiance : bornes, valeurs connues seulement, rien de noté ne fait aucune entrée", () => {
    expect(groupField(null)).toEqual({});
    expect(groupField({ Alex: {}, Camille: 3, Sacha: { climbM: -1, altitudeM: 12000.5, dva: "oui", scale: "x", roles: ["chef"], grade: "" } })).toEqual({});
    expect(groupField({ Alex: { climbM: 900, altitudeM: 9000, dva: "jamais", roles: ["corde", "trace", "trace"], grade: "x".repeat(50), poids: 70 } }).group).toEqual({
      Alex: { climbM: 900, altitudeM: 9000, dva: "jamais", roles: ["trace", "corde"], grade: "x".repeat(20) },
    });
  });

  it("garde la version 1 et s'ouvre sans le champ", () => {
    const read = readSavedOuting(JSON.parse(JSON.stringify(noted())))!;
    expect(read.version).toBe(1);
    expect(read.prep?.group).toEqual(noted().prep?.group);
    expect(readSavedOuting(JSON.parse(JSON.stringify(draft())))!.prep).not.toHaveProperty("group");
  });

  it("s'efface avec le prénom retiré : un prénom ajouté ensuite ne reçoit rien", () => {
    const without = withContent(noted(), "organisation", { details: { participants: ["Camille", "Sacha"] } });
    expect(without.prep?.group).toEqual({ Camille: { rope: "jamais" } });
    const back = withContent(without, "organisation", { details: { participants: ["Camille", "Sacha", "Alex"] } });
    expect(notesOf(back.prep?.group, "Alex")).toEqual({});
    expect(readSavedOuting({ ...noted(), details: { ...noted().details, participants: ["Camille"] } })!.prep?.group).toEqual({ Camille: { rope: "jamais" } });
  });

  it("ne prend pas un prénom pour une propriété d'objet", () => {
    const outing = draft(["constructor", "__proto__"]);
    expect(notesOf(outing.prep?.group, "constructor")).toEqual({});
    expect(notesOf(withPerson(outing, "__proto__", { dva: "fait" }).prep?.group, "__proto__")).toEqual({ dva: "fait" });
  });

  it("ne suit pas une sortie qu'on refait", () => {
    expect(startAgain(noted(), "s2", now).prep).not.toHaveProperty("group");
  });

  it("se fusionne par personne et par critère", () => {
    const base = noted();
    const mine = withPerson(base, "Alex", { climbM: 1000, roles: [] });
    const stored = withPerson(withPerson(base, "Alex", { altitudeM: 3000 }), "Sacha", { crevasse: "fait" });
    const merged = mergeOutings(base, mine, stored, now.toISOString()).prep!.group!;
    expect(merged.Alex).toMatchObject({ climbM: 1000, altitudeM: 3000, grade: "Sentinelle" });
    expect(merged.Alex).not.toHaveProperty("roles");
    expect(merged.Camille).toEqual({ rope: "jamais" });
    expect(merged.Sacha).toEqual({ crevasse: "fait" });
    const removed = withContent(base, "organisation", { details: { participants: ["Camille", "Sacha"] } });
    expect(mergeOutings(base, removed, stored, now.toISOString()).prep!.group).not.toHaveProperty("Alex");
  });
});

describe("la mise en regard", () => {
  it("dit les manques en nombres et liste ce qui est noté, dans l'ordre du groupe", () => {
    const rows = rowsOf(withRelief(noted(), relief()));
    expect(rows.rope).toMatchObject({ course: "La trace traverse un glacier.", missing: "2 sur 3 sans rien de noté sur l’encordement.", noted: ["Camille : Pas encore"] });
    expect(rows.crevasse.missing).toBe("3 sur 3 sans rien de noté sur l’entraînement au secours en crevasse.");
    expect(rows.dva).toMatchObject({ missing: "2 sur 3 sans rien de noté sur l’entraînement DVA.", noted: ["Alex : Déjà fait"] });
    expect(rows.crampons.missing).toContain("3 sur 3");
    expect(rows.climb.course).toMatch(/^Course : 1\s400\sm D\+/);
    expect(rows.climb.noted[0]).toMatch(/^Alex : 4\s321\sm$/);
    expect(rows.altitude.course).toMatch(/^Point haut du tracé : 2\s400\sm\.$/);
    expect(rows.grade).toMatchObject({ course: expect.stringContaining("PD"), noted: ["Alex : Sentinelle"] });
    expect(rows.exposed.course).toContain("arête");
    expect(rows["role-trace"].missing).toBe("Personne n’est noté pour la trace hors ligne.");
    expect(rows["role-alerte"]).toMatchObject({ missing: null, noted: ["L’alerte : Alex"] });
  });

  it("dit que dénivelé et point haut portent sur une trace aux altitudes incomplètes", () => {
    const partialGpx = `<gpx version="1.1" creator="fictif" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="45.9" lon="6.9"><ele>1000</ele></trkpt><trkpt lat="45.91" lon="6.9"></trkpt><trkpt lat="45.92" lon="6.9"><ele>2400</ele></trkpt></trkseg></trk></gpx>`;
    const rows = rowsOf({ ...draft(), main: { ...main, text: partialGpx } });
    expect(rows.climb.course).toContain("altitude incomplète");
    expect(rows.altitude.course).toContain("altitude incomplète");
  });

  it("ne compare pas une cotation d'un autre référentiel", () => {
    const outing = withPerson(draft(), "Alex", { scale: "ffme-global", grade: "AD" });
    expect(rowsOf(outing).grade.noted[0]).toContain("autre référentiel : non comparée");
  });

  it("dit ce qui manque de la course, avec l'étape", () => {
    expect(rowsOf({ ...draft(), main: null }).track).toMatchObject({ go: "lieu" });
    expect(rowsOf(draft()).terrain).toMatchObject({ go: "terrain", course: expect.stringContaining("pas lu") });
    const stale = { ...withRelief(draft(), relief()), main: { ...main, text: gpx.replace("2400", "2500") } };
    expect(rowsOf(stale).terrain.course).toContain("autre tracé");
    const partial = rowsOf(withRelief(draft(), relief({ glaciers: { ...relief().glaciers, crossed: [], crossedTotal: 0, failed: ["ign"] } })));
    expect(partial.glacier.go).toBe("terrain");
    expect(partial).not.toHaveProperty("rope");
    expect(rowsOf({ ...draft(), rating: { activity: "", scale: "", grade: "", source: "", year: "" } }).activity.go).toBe("lieu");
  });

  it("ne dit jamais un niveau suffisant, même quand rien ne manque", () => {
    let outing = withRelief(draft(["Alex"]), relief());
    outing = withPerson(outing, "Alex", { climbM: 2000, altitudeM: 4000, scale: "cas-montagne", grade: "D", exposed: "fait", crampons: "fait", rope: "fait", crevasse: "fait", dva: "fait", roles: ["trace", "corde", "alerte"] });
    expect(facing(outing, track).every((row) => row.missing === null)).toBe(true);
    expect(facingReview(outing)).toBeNull();
    for (const text of [said(outing), said(withRelief(noted(), relief()))]) {
      expect(text).not.toMatch(/sûr|sans risque|suffisant|adapté|prêt|complet\b|\bOK\b|tout le monde|sans expérience|%|moyenne/i);
    }
  });

  it("à ski, demande l'entraînement DVA sans pente lue ni trace, une seule fois", () => {
    for (const outing of [{ ...doing("ski"), main: null }, doing("ski"), withRelief(doing("ski"), relief())]) {
      const rows = facing(outing, outing.main ? track : null).filter((row) => row.id === "dva");
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ missing: "3 sur 3 sans rien de noté sur l’entraînement DVA.", source: { url: expect.stringContaining("slf.ch") } });
    }
    expect(rowsOf(doing("randonnee"))).not.toHaveProperty("dva");
    expect(facingReview(withPerson({ ...doing("ski"), main: null }, "Alex", { climbM: 1 }))).toContain("l’entraînement DVA (3 sur 3)");
  });

  it("dit ce qui n'est pas regardé au-dessus des passages à 30°", () => {
    expect(rowsOf(withRelief(draft(), relief())).dva.course).toBe("Des passages à 30° ou plus sont lus sous la trace. AlpiSafe ne regarde pas au-dessus et ne sait pas s’il y aura de la neige.");
  });

  it("demande le terrain exposé en randonnée T4 à T6 du CAS, saisie ou lue sur camptocamp", () => {
    const typed = doing("randonnee", { scale: "cas-rando", grade: "T4" });
    const copied = { ...doing("randonnee"), main: { ...main, text: fromC2c([["T (CAS)", "T5"]]) } };
    for (const outing of [typed, copied]) {
      expect(rowsOf(outing).exposed).toMatchObject({ course: expect.stringContaining("Randonnée T4 à T6"), source: { url: expect.stringContaining("echelle_cotation_randonnee") } });
      expect(facingReview(withPerson(outing, "Alex", { climbM: 1 }))).toContain("le terrain exposé (3 sur 3)");
    }
    expect(rowsOf(doing("randonnee", { scale: "cas-rando", grade: "T3" }))).not.toHaveProperty("exposed");
    expect(rowsOf(doing("randonnee", { scale: "ffrando", grade: "T4" }))).not.toHaveProperty("exposed");
  });

  it("ne dit la corde manquante que là où la course l'appelle", () => {
    const asked = (outing: SavedOuting) => rowsOf(outing)["role-corde"]?.missing ?? null;
    const missing = "Personne n’est noté pour apporter la corde.";
    for (const outing of [doing("alpinisme"), doing("escalade"), doing("via-ferrata"), doing("ski"), doing(""), withRelief(doing("randonnee"), relief())]) expect(asked(outing)).toBe(missing);
    for (const outing of [doing("randonnee"), withRelief(doing("randonnee"), noGlacier), withRelief(doing("ski"), noGlacier)]) expect(asked(outing)).toBeNull();
    expect(rowsOf(withPerson(doing("randonnee"), "Alex", { roles: ["corde"] }))["role-corde"].noted).toEqual(["Apporter la corde : Alex"]);
    expect(facingReview(withPerson(doing("randonnee"), "Alex", { climbM: 1 }))).not.toContain("corde");
    expect(facingReview(withPerson(doing("alpinisme"), "Alex", { climbM: 1 }))).toContain("apporter la corde");
  });

  it("compte les prénoms et cite le CAS selon l'activité, sans dire « tu pars seul »", () => {
    const size = (outing: SavedOuting) => rowsOf(outing).size;
    expect(size(draft(["Alex"])).course).toBe("1 prénom dans la liste du groupe. Si le tien n’y est pas, compte-toi en plus.");
    expect(size(draft()).course).toContain("3 prénoms");
    expect(size(doing("alpinisme"))).toMatchObject({ note: "Le CAS cite 2 à 6 comme taille idéale d’un groupe et déconseille de partir seul.", source: { url: expect.stringContaining("when-mountaineering") } });
    expect(size(doing("randonnee"))).toMatchObject({ note: "Le CAS rappelle que, seul, un petit incident peut vite devenir une urgence.", source: { url: expect.stringContaining("when-hiking") } });
    for (const activity of ["ski", "escalade", "via-ferrata", ""] as const) expect(size(doing(activity))).not.toHaveProperty("note");
    for (const activity of ["ski", "alpinisme", "randonnee"] as const) expect(said(doing(activity))).not.toMatch(/pars seul/i);
  });

  it("montre les cotations lues sur camptocamp avec leur échelle, sans rien convertir", () => {
    const outing = { ...doing("ski"), main: { ...main, text: fromC2c([["ski, Labande globale", "PD"], ["ski, Labande", "S3"], ["ski, Toponeige", "2.2"], ["exposition, ski", "E1"]]) } };
    const rows = rowsOf(withPerson(outing, "Alex", { scale: "cas-ski", grade: "AD" }));
    expect(rows["c2c-grades"].course).toBe("Cotations lues sur camptocamp, à vérifier : PD (Ski : globale (Labande)), S3 (Ski : passage clé (Labande)), 2.2 (Ski : descente (Toponeige)), E1 (Exposition à ski). AlpiSafe ne convertit aucune échelle.");
    expect(rows).not.toHaveProperty("no-grade");
    expect(rows.grade.noted).toEqual(["Alex : AD (CAS, courses à ski (F à EX))"]);
    expect(rows.grade.noted[0]).not.toContain("non comparée");
    expect(rowsOf(doing("ski"))["no-grade"]).toBeDefined();
  });

  it("dit que la mise en regard n'est pas complète, et ne pose pas de question sans source", () => {
    expect(frGroupe.notComplete).toBe("Mise en regard non complète : la course peut demander autre chose.");
    expect(frGroupe.noHealth).toBe("AlpiSafe ne demande ni santé ni fatigue du jour.");
    expect(frGroupe.climb).toBe("Plus grand dénivelé positif en une journée, 3 derniers mois (m)");
    expect(frGroupe.skills.crevasse).toBe("Entraînement au secours en crevasse");
    expect(frGroupe.done).toBe("« Déjà fait » ne dit ni quand, ni si c’était encadré.");
    expect(frGroupe.roles.corde).toBe("Apporter la corde");
  });

  it("ne dit rien sans prénom", () => {
    expect(facing(draft([]), track)).toEqual([]);
  });
});

describe("« Relire »", () => {
  it("reprend les manques en nombres, sans prénom ni réponse", () => {
    const line = buildReview(withRelief(noted(), relief()), now).toCheck.find((item) => item.id === "groupe-course")!;
    expect(line).toMatchObject({ step: "organisation", action: "Compléter" });
    expect(line.text).toContain("l’encordement (2 sur 3)");
    expect(line.text).toContain("Personne n’est noté pour : la trace hors ligne, apporter la corde.");
    expect(line.text).not.toMatch(/Alex|Camille|Sacha|Sentinelle|4\s?321/);
  });

  it("tient en une phrase hors « À vérifier » tant qu'aucune réponse n'est notée", () => {
    const review = buildReview(withRelief(draft(), relief()), now);
    expect(review.toCheck.some((item) => item.id === "groupe-course")).toBe(false);
    expect(review.notAssessed.find((item) => item.id === "groupe-course")).toMatchObject({ title: "Le groupe face à la course", text: "Rien de noté, facultatif.", action: null });
    expect(buildReview(draft([]), now).notAssessed.some((item) => item.id === "groupe-course")).toBe(false);
    expect(buildReview(noted(), now).notAssessed.some((item) => item.id === "groupe-course")).toBe(false);
  });

  it("n'ajoute rien à « À vérifier » tant que rien n'est noté, ni sur une sortie faite", () => {
    expect(facingReview(draft())).toBeNull();
    const done = buildReview({ ...noted(), status: "faite", done: { on: "2026-12-20", note: "" } }, now);
    expect([...done.toCheck, ...done.filled].some((item) => item.id === "groupe-course")).toBe(false);
  });
});

describe("les réponses restent sur l'appareil", () => {
  it("aucune copie des sorties ne les porte", () => {
    const { text } = writeCopy([noted()], now);
    expect(leaks(text)).toEqual([]);
    expect(readCopy(text)).toMatchObject({ status: "ok" });
  });

  it("ni la préparation donnée, qui porte le GPX", () => {
    expect(leaks(writeGiven(noted(), "g1", now).text)).toEqual([]);
  });

  it("ni la copie dans le compte", async () => {
    await saveAccountOuting(noted());
    expect(sent).toHaveLength(1);
    expect(leaks(JSON.stringify(sent))).toEqual([]);
  });

  it("ni le lien et le texte du programme, ni l'agenda, ni la fiche imprimable", () => {
    const programme = buildProgramme(noted(), { madeAt: now.getTime(), back: { day: "2027-01-05", time: "17:00" }, contact: { name: "", phone: "" }, withPeople: true, withKit: true });
    const link = Buffer.from(encodeProgramme(programme), "base64url").toString("utf8");
    const sheet = sheetFromSaved(noted(), { includeNames: true });
    expect(sheet.status).toBe("ok");
    for (const out of [JSON.stringify(programme), link, programmeText(programme), JSON.stringify(agendaOf(noted(), "2026-12-23", "https://exemple.invalid")), JSON.stringify(sheet)]) {
      expect(leaks(out)).toEqual([]);
    }
  });

  it("sortent d'une copie avec le proche à prévenir, par la même porte", () => {
    const both = noted();
    both.prep!.rescue = { name: "Proche fictif", phone: "0600000000", means: [], worryDay: "", worryAt: "" };
    const { text } = writeCopy([both], now);
    expect(leaks(text)).toEqual([]);
    expect(text).not.toMatch(/Proche fictif|0600000000/);
    expect(keepPrivate(withoutPrivate(both), both).prep).toMatchObject({ rescue: { name: "Proche fictif" }, group: noted().prep!.group });
  });

  it("restent quand une version sans elles revient d'un fichier ou du compte", () => {
    const back = withoutPrivate(noted());
    expect(back.prep).not.toHaveProperty("group");
    expect(keepPrivate(back, noted()).prep?.group).toEqual(noted().prep?.group);
    const fewer = { ...back, details: { ...back.details, participants: ["Camille"] } };
    expect(keepPrivate(fewer, noted()).prep?.group).toEqual({ Camille: { rope: "jamais" } });
    expect(keepPrivate(back, null)).toBe(back);
  });
});
