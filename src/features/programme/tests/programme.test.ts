import { describe, expect, it } from "vitest";
import { EMPTY_PREP, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { backBeforeStart, buildProgramme, encodeProgramme, isPastProgramme, lastDay, programmeText, readProgramme, telHref, whenOf, type Programme, type ShareChoices } from "../logique/programme";

const place: PrepPlace = { kind: "itineraire", name: "Aiguille fictive 🏔️", where: "Écrins", lat: 44.921234567, lng: 6.331234567, zoom: 12, source: "c2c", url: "https://www.camptocamp.org/routes/42" };
const base = readSavedOuting({
  version: 1, id: "secret-id", savedAt: "2026-12-26T10:00:00Z", title: "Course d’été à l’Aiguille 🏔️",
  main: { fileName: "trace.gpx", text: "<gpx>TRACE-SECRETE</gpx>", demo: false },
  details: { date: "2027-01-02", days: "2", participants: ["Camille", "Noé"] },
  timing: { start: "06:30", pause: "", pace: { flatKmH: "4", ascentMH: "300", descentMH: "500" } },
  planB: { checkpoint: "", limit: "13:00", note: "On redescend par le même chemin." },
  checklist: [{ label: "Corde", done: true }],
  prep: {
    ...EMPTY_PREP, place, access: "Car de 6 h\nParking du bas", triggers: "Vent fort au col",
    night: { planned: true, hut: "Refuge Imaginaire", booking: "confirmee", bookedFor: "2027-01-02", bookedHut: "Refuge Imaginaire" },
    weather: { read: null, note: "NOTE-METEO" },
    terrain: [{ id: "n", kind: "perso", text: "NOTE-PERSO", observedOn: "", area: "", source: "", addedOn: "", signs: [] }],
  },
})!;

const choices: ShareChoices = { madeAt: Date.UTC(2026, 11, 26, 13, 5), back: { day: "2027-01-03", time: "18:00" }, contact: { name: "Alix", phone: "+33 6 00 00 00 00" }, withPeople: false, withKit: true };
const built = buildProgramme(base, choices);
const read = (code: string) => readProgramme(`#${code}`);
const readOk = (code: string): Programme => {
  const result = read(code);
  if (result.state !== "lu") throw new Error(result.state);
  return result.programme;
};
const raw = (data: unknown) => Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
const decoded = (code: string) => JSON.parse(Buffer.from(code, "base64url").toString("utf8"));

describe("aller-retour", () => {
  it("relit exactement ce qui a été construit, accents et emoji compris", () => {
    const code = encodeProgramme(built);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(readOk(code)).toEqual(built);
    expect(built.title).toBe("Course d’été à l’Aiguille 🏔️");
    expect(built.access).toBe("Car de 6 h\nParking du bas");
    expect(built.night).toEqual({ hut: "Refuge Imaginaire", booking: "confirmee", day: "2027-01-02" });
    expect(built.place).toEqual({ name: "Aiguille fictive 🏔️", where: "Écrins", lat: 44.92123, lng: 6.33123, source: "c2c", id: 42 });
  });

  it("fait aussi l'aller-retour d'un programme presque vide", () => {
    const empty = buildProgramme(readSavedOuting({ version: 1, id: "a", savedAt: "x", title: "Vide", main: { fileName: "a.gpx", text: "<gpx/>" } })!, { ...choices, back: { day: "", time: "" }, contact: { name: "", phone: "" } });
    expect(readOk(encodeProgramme(empty))).toEqual(empty);
    expect(empty).toMatchObject({ place: null, night: null, start: "", people: [], kit: [] });
  });

  it("garde une période et l'état reporté", () => {
    const outing: SavedOuting = { ...base, status: "reportee", details: { ...base.details, date: "" }, prep: { ...base.prep!, period: { from: "2027-02-01", to: "2027-02-07" } } };
    const programme = buildProgramme(outing, choices);
    expect(readOk(encodeProgramme(programme))).toMatchObject({ status: "reportee", date: "", period: { from: "2027-02-01", to: "2027-02-07" } });
  });
});

describe("ce qui ne part jamais", () => {
  const json = JSON.stringify(decoded(encodeProgramme(built)));

  it("ne porte ni trace, ni note, ni identifiant, ni adresse web", () => {
    for (const secret of ["TRACE-SECRETE", "NOTE-METEO", "NOTE-PERSO", "secret-id", "http", "camptocamp.org", "trace.gpx"]) expect(json).not.toContain(secret);
  });

  it("n'emporte les prénoms que sur demande, et le matériel peut être retiré", () => {
    expect(built.people).toEqual([]);
    expect(json).not.toContain("Camille");
    const chosen = buildProgramme(base, { ...choices, withPeople: true, withKit: false });
    expect(chosen.people).toEqual(["Camille", "Noé"]);
    expect(chosen.kit).toEqual([]);
  });
});

describe("lien abîmé ou fabriqué", () => {
  const code = encodeProgramme(built);

  it("dit qu'il n'y a pas de programme quand l'adresse n'en porte pas", () => {
    expect(readProgramme("")).toEqual({ state: "vide" });
    expect(readProgramme("#")).toEqual({ state: "vide" });
  });

  it("refuse le lien coupé à chaque longueur", () => {
    for (let length = 1; length < code.length; length += 1) expect(read(code.slice(0, length)).state, String(length)).toBe("abime");
  });

  it("refuse ce qui n'est pas un programme", () => {
    for (const hash of ["#contenu", "#%%%", `#${raw([1])}`, `#${raw({ t: "x" })}`, `#${raw({ v: "1", at: 1, t: "x" })}`, `#${raw({ v: 1, t: "x" })}`, `#${"a".repeat(200_000)}`]) {
      expect(readProgramme(hash).state, hash.slice(0, 40)).toBe("abime");
    }
  });

  it("dit qu'une version plus récente demande une page à jour", () => {
    expect(read(raw({ v: 2, at: 1 }))).toEqual({ state: "recent" });
  });

  it("coupe les champs trop longs", () => {
    const long = "x".repeat(700);
    const programme = readOk(raw({ v: 1, at: 1, t: long, a: long, h: long, g: Array(30).fill(0).map((_, i) => `${i}${long}`), m: Array(110).fill("x".repeat(200)), c: { n: long, t: long } }));
    expect(programme.title).toHaveLength(120);
    expect(programme.access).toHaveLength(600);
    expect(programme.start).toBe("");
    expect(programme.people).toHaveLength(20);
    expect(programme.people[0]).toHaveLength(40);
    expect(programme.kit).toHaveLength(100);
    expect(programme.kit[0]).toHaveLength(80);
    expect(programme.contact.name).toHaveLength(60);
    expect(programme.contact.phone).toHaveLength(30);
  });

  it("retire les caractères de contrôle et d'inversion du sens d'écriture", () => {
    const programme = readOk(raw({ v: 1, at: 1, t: "a‮b\u0000c\nd⁦e", a: "un\r\ndeux‏\u0007", c: { n: "\u202DAl\tix", t: "06‮00" } }));
    expect(programme.title).toBe("abc de");
    expect(programme.access).toBe("un\ndeux");
    expect(programme.contact).toEqual({ name: "Al ix", phone: "0600" });
  });

  it("garde le HTML comme du texte", () => {
    expect(readOk(raw({ v: 1, at: 1, t: "<img src=x onerror=alert(1)>" })).title).toBe("<img src=x onerror=alert(1)>");
  });

  it("ne fait un lien que d'un numéro qui en a la forme", () => {
    expect(telHref("+33 6 00 00 00 00")).toBe("tel:+33600000000");
    expect(telHref("06.00.00.00.00")).toBe("tel:0600000000");
    for (const phone of ["", "appelle Alix", "javascript:alert(1)", "112;ext=9", "06 00 ou 07 00", "1".repeat(20)]) expect(telHref(phone), phone).toBeNull();
  });

  it("écarte un faux numéro de fiche, des coordonnées impossibles et une date qui n'existe pas", () => {
    const place = { n: "Lieu", w: "", la: 45, lo: 6, s: "c2c", i: "42/../x" };
    expect(readOk(raw({ v: 1, at: 1, p: place })).place!.id).toBeNull();
    expect(readOk(raw({ v: 1, at: 1, p: { ...place, i: -3 } })).place!.id).toBeNull();
    expect(readOk(raw({ v: 1, at: 1, p: { ...place, s: "ign", i: 42 } })).place!.id).toBeNull();
    expect(readOk(raw({ v: 1, at: 1, p: { ...place, la: 4500 } })).place).toBeNull();
    expect(readOk(raw({ v: 1, at: 1, p: { ...place, s: "ailleurs" } })).place).toBeNull();
    expect(readOk(raw({ v: 1, at: 1, d: "2027-02-30", r: ["2027-03-02", "2027-03-01"], h: "25:00", rj: "demain", s: "x" }))).toMatchObject({ date: "", period: null, start: "", back: { day: "", time: "" }, status: "preparation" });
  });
});

describe("dates", () => {
  it("donne le dernier jour d'une sortie datée, pour préremplir le retour", () => {
    expect(lastDay("2027-01-31", 2)).toBe("2027-02-01");
    expect(lastDay("2027-01-31", 1)).toBe("2027-01-31");
    expect(lastDay("", 2)).toBe("");
  });

  it("dit qu'une date est passée après le dernier jour annoncé, pas avant", () => {
    expect(isPastProgramme(built, "2027-01-03")).toBe(false);
    expect(isPastProgramme(built, "2027-01-04")).toBe(true);
    expect(isPastProgramme({ ...built, date: "", back: { day: "", time: "" }, period: { from: "2027-01-01", to: "2027-01-05" } }, "2027-01-05")).toBe(false);
    expect(isPastProgramme({ ...built, date: "", back: { day: "", time: "" } }, "2030-01-01")).toBe(false);
  });
});

describe("texte à coller", () => {
  it("dit tout, avec le crédit de la source, sans verdict", () => {
    const text = programmeText(buildProgramme({ ...base, dayStarts: ["06:30"] }, { ...choices, withPeople: true }));
    for (const part of [
      "Course d’été à l’Aiguille 🏔️", "Samedi 2 janvier 2027", "2 jours", "AlpiSafe ne l’a pas vérifié", "Aiguille fictive 🏔️", "44.92123, 6.33123",
      "Départ : 06 h 30", "Retour prévu : dimanche 3 janvier 2027 à 18 h 00", "Personne à prévenir : Alix, +33 6 00 00 00 00", "Parking du bas",
      "Refuge Imaginaire", "Réservation : Confirmée pour le 2 janvier 2027", "Camille, Noé", "Corde", "Vent fort au col", "On redescend par le même chemin.", "13 h 00", "Ailleurs en Europe : 112",
      "https://www.camptocamp.org/routes/history/42/fr", "https://creativecommons.org/licenses/by-sa/3.0/",
    ]) expect(text).toContain(part);
    expect(text).not.toMatch(/sûr|validé|prêt à partir/i);
  });

  it("annonce d'abord l'annulation, et écrit « non noté » pour départ, retour et personne à prévenir", () => {
    const programme = buildProgramme({ ...base, status: "annulee", timing: { ...base.timing, start: "" } }, { ...choices, back: { day: "", time: "" }, contact: { name: "", phone: "" } });
    const text = programmeText(programme);
    expect(text.indexOf("Sortie annulée")).toBeLessThan(text.indexOf("Départ"));
    for (const line of ["Départ : non noté", "Retour prévu : non noté", "Personne à prévenir : non notée"]) expect(text).toContain(line);
  });
});

describe("ce qui doit rester attaché à sa valeur", () => {
  const night = (bookedFor: string): SavedOuting => ({ ...base, prep: { ...base.prep!, night: { ...base.prep!.night, bookedFor } } });

  it("dit la réservation avec sa date quand elle est notée, sans elle sinon", () => {
    expect(programmeText(buildProgramme(night("2027-02-14"), choices))).toContain("Réservation : Confirmée pour le 14 février 2027");
    const undated = buildProgramme(night(""), choices);
    expect(undated.night).toEqual({ hut: "Refuge Imaginaire", booking: "confirmee", day: "" });
    expect(programmeText(undated)).toMatch(/Réservation : Confirmée$/m);
    expect(readOk(raw({ v: 1, at: 1, n: { h: "x", b: "confirmee", d: "2027-02-30" } })).night!.day).toBe("");
  });

  it("dit combien de jours dans la période, et garde la forme courte pour un seul", () => {
    const period = { from: "2027-02-01", to: "2027-02-28" };
    const outing = (days: string): SavedOuting => ({ ...base, details: { ...base.details, date: "", days }, prep: { ...base.prep!, period } });
    expect(whenOf(buildProgramme(outing("3"), choices))).toBe("3 jours, entre le lundi 1er février 2027 et le dimanche 28 février 2027");
    expect(whenOf(buildProgramme(outing("1"), choices))).toBe("Du lundi 1er février 2027 au dimanche 28 février 2027");
  });

  it("prend le départ du premier jour sur plusieurs jours, sinon celui affiché sur « Relire »", () => {
    expect(buildProgramme({ ...base, dayStarts: ["05:15", "07:00"] }, choices).start).toBe("05:15");
    expect(buildProgramme(base, choices).start).toBe("06:30");
    expect(buildProgramme({ ...base, dayStarts: ["05:15"], details: { ...base.details, days: "1" } }, choices).start).toBe("06:30");
  });

  it("garde le point de passage de l'heure limite, tant qu'il existe", () => {
    const at = (checkpoint: string): SavedOuting => ({ ...base, checkpoints: [{ id: "c1", index: 3, name: "Col fictif", origin: "ajout" }], planB: { ...base.planB, checkpoint } });
    const programme = buildProgramme(at("c1"), choices);
    expect(readOk(encodeProgramme(programme)).limitAt).toBe("Col fictif");
    expect(programmeText(programme)).toContain("Heure limite : 13 h 00, Col fictif");
    expect(buildProgramme(at("arrivee"), choices).limitAt).toBe("Arrivée");
    expect(buildProgramme(at("disparu"), choices).limitAt).toBe("");
    expect(programmeText(buildProgramme(at("disparu"), choices))).toMatch(/Heure limite : 13 h 00$/m);
  });

  it("repère un retour noté avant le départ ou avant la période", () => {
    const one = { ...built, start: "06:30" };
    expect(backBeforeStart({ ...one, back: { day: "2027-01-01", time: "" } })).toBe("depart");
    expect(backBeforeStart({ ...one, back: { day: "2027-01-02", time: "05:00" } })).toBe("depart");
    expect(backBeforeStart({ ...one, back: { day: "2027-01-02", time: "18:00" } })).toBeNull();
    expect(backBeforeStart({ ...one, back: { day: "", time: "05:00" } })).toBeNull();
    const period = { ...one, date: "", period: { from: "2027-02-01", to: "2027-02-07" } };
    expect(backBeforeStart({ ...period, back: { day: "2027-01-31", time: "" } })).toBe("periode");
    expect(backBeforeStart({ ...period, back: { day: "2027-02-01", time: "01:00" } })).toBeNull();
  });
});

describe("texte reçu, au caractère près", () => {
  it("retire « (0) » après un indicatif et refuse les numéros de moins de trois chiffres", () => {
    expect(telHref("+33 (0)6 00 00 00 00")).toBe("tel:+33600000000");
    expect(telHref("(0) 41 000 00 00")).toBe("tel:0410000000");
    expect(telHref("12")).toBeNull();
    expect(telHref("112")).toBe("tel:112");
  });

  it("retire les caractères invisibles, sauf les liants des émojis et de certaines écritures", () => {
    const hidden = [0xad, 0x115f, 0x1160, 0x180e, 0x200b, 0x2060, 0x2061, 0x2064, 0x3164, 0xfeff, 0xffa0].map((point) => String.fromCodePoint(point)).join("");
    expect(readOk(raw({ v: 1, at: 1, t: `a${hidden}b` })).title).toBe("ab");
    const joined = "\u{1F9D7}\u200D\u2640 \u0645\u200C\u0646";
    expect(readOk(raw({ v: 1, at: 1, t: joined })).title).toBe(joined);
  });

  it("ne coupe pas un émoji en deux et ramène les lignes vides à une seule", () => {
    expect(readOk(raw({ v: 1, at: 1, t: `${"x".repeat(119)}🏔🏔` })).title).toBe(`${"x".repeat(119)}🏔`);
    expect(readOk(raw({ v: 1, at: 1, a: "un\n\n\n\n \n\ndeux\n\ntrois" })).access).toBe("un\n\ndeux\n\ntrois");
  });
});
