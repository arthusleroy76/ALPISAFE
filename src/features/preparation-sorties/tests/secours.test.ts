import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { findAreas } from "@/features/preparation-sorties/donnees/elsewhere-contour";
import { writeCopy, readCopy } from "@/features/carnet/logique/copie";
import { agendaOf, writeGiven } from "@/features/carnet/logique/donner";
import { startAgain } from "@/features/carnet/logique/repartir";
import { saveAccountOuting } from "@/features/comptes/donnees/account-outings";
import { newDraft, withContent, withTrack, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { areaKey, areaPoints, zonesOf } from "@/features/preparation-sorties/logique/secours/area";
import { keepContact, PREP_EXPORT, readRescue, withoutContact, withRescue } from "@/features/preparation-sorties/logique/secours/contact";
import { callFacts, familyMessage, worryOf } from "@/features/preparation-sorties/logique/secours/fiche";
import { withLiechtenstein } from "@/features/preparation-sorties/logique/secours/liechtenstein";
import { numbersFor } from "@/features/preparation-sorties/logique/secours/numbers";
import { buildGpx } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { sheetFromSaved } from "@/features/preparation-sorties/logique/sortie/sheet-from-saved";
import { buildProgramme, encodeProgramme, programmeText } from "@/features/programme/logique/programme";
import { parseGpx } from "@/shared/gpx/parse";

const sent = vi.hoisted(() => [] as unknown[]);
vi.mock("@/shared/supabase/supabase-browser-lazy", () => ({
  loadSupabaseBrowserClient: async () => ({ from: () => ({ upsert: async (row: unknown) => (sent.push(row), { error: null }) }) }),
}));

/** Prénom et numéro fictifs (plage réservée à la fiction). */
const NAME = "Zébulon";
const PHONE = "06 39 98 00 42";
const place: PrepPlace = { kind: "lieu", name: "Col fictif", where: "Savoie", lat: 45.38, lng: 6.83, zoom: 12, source: "ign", url: null };
const gpx = `<gpx version="1.1"><trk><trkseg><trkpt lat="45.1" lon="6.2"><ele>1500</ele></trkpt><trkpt lat="45.12" lon="6.22"><ele>2100</ele></trkpt></trkseg></trk></gpx>`;
const bare = newDraft(place, new Date("2027-01-01T10:00:00Z"), "s1");
const tracked = withTrack(bare, { fileName: "a.gpx", text: gpx, demo: false }, place);
const dated = withContent(withWhen(tracked, { date: "2027-02-14" }), "organisation", { details: { participants: ["Une", "Autre"] }, timing: { start: "07:00" } });
const full = withRescue(dated, { name: NAME, phone: PHONE, means: ["telephone", "balise"], worryAt: "18:00" });

const nowhere = (text: string) => {
  expect(text).not.toContain(NAME);
  expect(text).not.toContain(PHONE);
  expect(text).not.toContain(PHONE.replaceAll(" ", ""));
};

describe("proche : lecture", () => {
  it("se relit, borné, sans rien inventer", () => {
    expect(readSavedOuting(JSON.parse(JSON.stringify(full)))!.prep!.rescue).toMatchObject({ name: NAME, phone: PHONE, means: ["telephone", "balise"], worryAt: "18:00", worryDay: "" });
    const read = readRescue({ name: "x".repeat(500), phone: "1".repeat(500), means: ["pigeon", "radio", "radio"], worryAt: "25:99", worryDay: "demain", sante: "non" })!;
    expect([read.name.length, read.phone.length, read.means, read.worryAt, read.worryDay]).toEqual([60, 30, ["radio"], "", ""]);
    expect(read).not.toHaveProperty("sante");
    for (const value of [null, "x", [], {}, { name: "  " }]) expect(readRescue(value)).toBeNull();
  });

  it("une ancienne sortie s'ouvre sans le champ", () => {
    expect(readSavedOuting(JSON.parse(JSON.stringify(dated)))!.prep).not.toHaveProperty("rescue");
  });
});

describe("le prénom et le téléphone ne sortent pas de l'appareil", () => {
  it("fichier donné à quelqu'un", () => nowhere(writeGiven(full, "n", new Date()).text));
  it("copie de toutes les sorties", () => {
    const { text } = writeCopy([full], new Date());
    nowhere(text);
    expect(readCopy(text)).toMatchObject({ status: "ok" });
    expect(text).toContain("18:00");
  });
  it("copie dans le compte", async () => {
    await saveAccountOuting(full);
    expect(sent).toHaveLength(1);
    nowhere(JSON.stringify(sent[0]));
    expect(full.prep!.rescue!.phone).toBe(PHONE);
  });
  it("lien et texte du programme", () => {
    const programme = buildProgramme(full, { madeAt: 1, back: { day: "", time: "" }, contact: { name: "", phone: "" }, withPeople: true, withKit: true });
    nowhere(programmeText(programme));
    nowhere(Buffer.from(encodeProgramme(programme), "base64url").toString("utf8"));
  });
  it("export GPX, fiche HTML, agenda", () => {
    nowhere(buildGpx({ name: full.title, gpx: parseGpx(gpx), checkpoints: full.checkpoints }));
    const sheet = sheetFromSaved(full, { includeNames: true });
    expect(sheet.status).toBe("ok");
    nowhere(JSON.stringify(sheet));
    nowhere(JSON.stringify(agendaOf(full, "2027-01-01", "https://exemple.invalid")));
  });
  it("nouvelle préparation à partir de la sortie", () => nowhere(JSON.stringify(startAgain(full, "n", new Date()))));
  it("le message au proche ne contient pas ses coordonnées", () => nowhere(familyMessage(full, ["france"], new Date("2027-02-01T10:00:00Z"))));
});

describe("le proche gardé sur l'appareil n'est pas effacé", () => {
  it("par une version venue d'un fichier ou du compte", () => {
    const copy = withoutContact(full);
    expect(copy.prep!.rescue).toMatchObject({ name: "", phone: "", worryAt: "18:00" });
    expect(keepContact(copy, full).prep!.rescue).toMatchObject({ name: NAME, phone: PHONE });
    expect(keepContact(dated, full).prep!.rescue).toMatchObject({ name: NAME, phone: PHONE });
    expect(keepContact({ ...dated, prep: null }, full).prep!.rescue).toMatchObject({ name: NAME, phone: PHONE });
    // La place reste celle du départ de la trace, comme à l'ouverture d'une sortie sans préparation.
    expect(keepContact({ ...dated, prep: null }, full).prep!.place).not.toBeNull();
    expect(keepContact({ ...dated, prep: null }, dated).prep).toBeNull();
  });

  it("par la fusion de deux écrans, champ par champ", () => {
    const merge = (from: SavedOuting, mine: SavedOuting, stored: SavedOuting) => mergeOutings(from, mine, stored, "2027-01-02T00:00:00.000Z").prep!.rescue;
    expect(merge(dated, { ...dated, title: "Ici" }, full)).toMatchObject({ name: NAME, phone: PHONE });
    expect(merge(full, withRescue(full, { worryAt: "19:00" }), withRescue(full, { phone: "06 39 98 00 43" }))).toMatchObject({ worryAt: "19:00", phone: "06 39 98 00 43", name: NAME });
    // Effacé à l'écran : il reste effacé.
    expect(merge(full, withRescue(full, { name: "", phone: "" }), full)).toMatchObject({ name: "", phone: "" });
  });

  it("tout effacer retire le champ", () => {
    expect(withRescue(full, { name: "", phone: "", means: [], worryAt: "" }).prep).not.toHaveProperty("rescue");
  });
});

describe("chaque champ de la préparation est classé", () => {
  it("un champ neuf de Prep doit dire s'il part ou s'il reste sur l'appareil", () => {
    const source = readFileSync("src/features/preparation-sorties/logique/parcours/prep.ts", "utf8");
    const body = /export type Prep = \{\n([\s\S]*?)\n\};/.exec(source)![1];
    const fields = [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((match) => match[1]);
    expect(fields.length).toBeGreaterThan(15);
    expect(Object.keys(PREP_EXPORT).sort()).toEqual(fields.sort());
  });
});

describe("numéros", () => {
  const written = (zones: string[]) => numbersFor(zones).rows.map((row) => `${row.country} : ${row.text}`).join(" | ");
  it("le 112 partout, en tête, puis les pays reconnus", () => {
    expect(written(["france"])).toBe("Partout : 112 | France : 112 (le ministère de l’Intérieur cite aussi le 18)");
    expect(written(["france", "suisse", "savoie"])).toContain("Suisse : 1414 ; en Valais, 144");
    expect(written(["italie", "venetie"])).toContain("118");
    expect(written(["autriche"])).toContain("140 (Vorarlberg : 144)");
    expect(numbersFor(["france"]).deaf).toBe(true);
    expect(numbersFor(["suisse"]).deaf).toBe(false);
  });
  it("pays non reconnu : le dire, même à côté d'un pays reconnu", () => {
    expect(numbersFor([])).toMatchObject({ unknown: true, rows: [{ text: "112" }] });
    expect(numbersFor(["autriche", "inconnu"]).unknown).toBe(true);
    expect(numbersFor(["france"]).unknown).toBe(false);
  });
  const at = async (...points: { lat: number; lng: number }[]) => zonesOf(points, (await findAreas(points))!);
  it.each([
    ["Zugspitze", { lat: 47.4211, lng: 10.9853 }, ["autriche"]],
    ["Vaduz", { lat: 47.141, lng: 9.521 }, ["suisse"]],
    ["Malbun", { lat: 47.102, lng: 9.609 }, ["autriche"]],
  ])("%s : le 112 en tête et les voisins", async (_, point, countries) => {
    const zones = await at(point);
    expect(zones).toEqual(expect.arrayContaining(countries));
    expect(numbersFor(zones).rows[0]).toMatchObject({ country: "Partout", text: "112" });
  });
  const located = async (...points: { lat: number; lng: number }[]) => zonesOf(points, withLiechtenstein(points, (await findAreas(points))!));
  it.each([
    ["Malbun", { lat: 47.102, lng: 9.609 }],
    ["Steg", { lat: 47.113, lng: 9.573 }],
  ])("%s : le Liechtenstein est nommé, avec son seul numéro, et le message au proche ne demande rien à vérifier", async (_, point) => {
    const zones = await located(point);
    expect(familyMessage(full, zones, new Date("2027-02-01T10:00:00Z"))).not.toContain("vérifie");
    const numbers = numbersFor(zones);
    expect(numbers.rows[0]).toMatchObject({ country: "Partout", text: "112" });
    expect(numbers.rows).toContainEqual(expect.objectContaining({ country: "Liechtenstein", numbers: ["144"], text: "144" }));
    expect(numbers.unknown).toBe(false);
  });
  it("Vaduz, à moins de 2 km de la Suisse : le Liechtenstein n'est pas affirmé", async () => {
    expect(await located({ lat: 47.141, lng: 9.521 })).not.toContain("liechtenstein");
  });
  it("jamais de Liechtenstein ailleurs le long du tour de la Suisse", async () => {
    const grid: { lat: number; lng: number }[] = [];
    for (let lat = 45.8; lat <= 47.85; lat += 0.02) for (let lng = 5.9; lng <= 10.55; lng += 0.02) grid.push({ lat, lng });
    const zones = withLiechtenstein(grid, (await findAreas(grid))!);
    const found = grid.filter((_, i) => zones[i].includes("liechtenstein"));
    expect(found.length).toBeGreaterThan(5);
    expect(found.filter(({ lat, lng }) => !(lat > 47.04 && lat < 47.28 && lng > 9.47 && lng < 9.66))).toEqual([]);
  }, 60_000);
  it("un point sans pays ne disparaît pas", async () => {
    expect(await at({ lat: 47.2, lng: 11.3 }, { lat: 47.8, lng: 11.1 })).toEqual(expect.arrayContaining(["autriche", "inconnu"]));
  });
  it("les points lus : la trace et le lieu, avec leur clé", () => {
    expect(areaPoints(tracked)).toEqual(expect.arrayContaining([{ lat: 45.38, lng: 6.83 }, { lat: 45.1, lng: 6.2 }, { lat: 45.12, lng: 6.22 }]));
    expect(areaKey(tracked)).not.toBe(areaKey(bare));
  });
});

describe("quoi dire et message au proche", () => {
  const at = new Date("2027-02-01T10:00:00Z");
  const loop = `<gpx version="1.1"><trk><trkseg><trkpt lat="45.1" lon="6.2"><ele>1500</ele></trkpt><trkpt lat="45.12" lon="6.22"><ele>2100</ele></trkpt><trkpt lat="45.101" lon="6.201"><ele>1510</ele></trkpt></trkseg></trk></gpx>`;
  const round = { ...full, main: { fileName: "b.gpx", text: loop, demo: false } };
  const days = (outing: SavedOuting, value: string) => ({ ...outing, details: { ...outing.details, days: value } });

  it("les coordonnées sont celles du départ prévu, pas de l'accident", () => {
    const said = callFacts(full).map((fact) => `${fact.label} : ${fact.text}`).join("\n");
    for (const part of ["45.10000, 6.20000", "1500 m", "Col fictif", "2 personnes notées", "Compte-toi"]) expect(said).toContain(part);
    expect(callFacts({ ...bare, prep: { ...bare.prep!, place: { ...place, source: "alpisafe", kind: "massif" } } }).map((f) => f.text).join(" ")).not.toContain("45.38000");
  });

  it("porte la consigne au proche, les numéros et ce qui était prévu", () => {
    const message = familyMessage(full, ["france"], at);
    expect(message).toContain("À partir de 18 h 00, si tu n’as pas de nouvelles et que tu n’arrives pas à me joindre, appelle les secours. Partout : 112 ; France : 112");
    expect(message).toContain("Si tu n’es pas dans le pays de la sortie, compose le 112 et dis où elle a lieu.");
    expect(message).toContain("(ce qui était prévu, pas là où je suis)");
    expect(message).not.toContain("Rega");
    expect(familyMessage(full, ["suisse"], at)).toContain("Pour la Suisse : Rega, +41 333 333 333.");
    expect(message).not.toContain("Compte-toi");
    expect(message).not.toContain("- Personnes");
    expect(message).not.toMatch(/\b(sûr|OK|validé|prêt|feu vert|score)\b/i);
  });

  it("sans heure notée, le dit et n'en propose pas", () => {
    const message = familyMessage(withRescue(full, { worryAt: "" }), ["france"], at);
    expect(message).toContain("Je n’ai pas noté d’heure");
    expect(message).not.toContain("18 h");
  });

  it("retour au départ seulement quand la trace y revient, sans nuit prévue", () => {
    expect(familyMessage(full, [], at)).not.toContain("Retour au départ");
    expect(familyMessage(round, [], at)).toContain("Retour au départ de la trace, estimé (calculé, pas promis) : ");
    expect(familyMessage({ ...round, prep: { ...round.prep!, night: { ...round.prep!.night, planned: true } } }, [], at)).not.toContain("Retour au départ");
    expect(familyMessage(days(round, "2"), [], at)).not.toContain("Retour au départ");
    expect(familyMessage(withContent(round, "organisation", { timing: { start: "" } }), [], at)).not.toContain("Retour au départ");
    expect(familyMessage(withContent(round, "organisation", { timing: { start: "23:00" } }), [], at)).toMatch(/Retour au départ.*1 j après le départ/);
  });

  it("sur plusieurs jours : la durée, le départ du premier jour, le jour d'inquiétude demandé", () => {
    const long = { ...days(full, "3"), dayStarts: ["05:30"] };
    const message = familyMessage(long, [], at);
    expect(message).toContain("3 jours, départ à 05 h 30");
    expect(message).toContain("jour non noté");
    expect(worryOf(long)).toMatchObject({ missingDay: true });
    expect(familyMessage(withRescue(long, { worryDay: "2027-02-16" }), [], at)).toContain("16 février à 18 h 00");
  });

  it("un jour d'inquiétude périmé n'est pas utilisé, et c'est dit", () => {
    const before = withRescue(days(full, "3"), { worryDay: "2027-02-13" });
    expect(worryOf(before)).toMatchObject({ ignored: "avant", day: "" });
    const single = withRescue(full, { worryDay: "2027-02-16" });
    expect(worryOf(single)).toMatchObject({ ignored: "un-jour", day: "" });
    for (const outing of [before, single]) expect(familyMessage(outing, [], at)).not.toMatch(/(13|16) février/);
  });

  it("une heure d'inquiétude avant le départ est signalée", () => {
    expect(worryOf(withRescue(full, { worryAt: "06:00" })).early).toBe(true);
    expect(worryOf(full).early).toBe(false);
    expect(worryOf(withRescue(days(full, "2"), { worryAt: "06:00", worryDay: "2027-02-15" })).early).toBe(false);
  });
});

describe("« Relire » reste juste", () => {
  it("la fiche ne ferme aucune ligne à vérifier", () => {
    expect(buildReview(full, new Date("2027-02-01T10:00:00Z")).toCheck).toEqual(buildReview(dated, new Date("2027-02-01T10:00:00Z")).toCheck);
  });
});
