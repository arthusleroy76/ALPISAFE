import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildIcs, morningTime, type AgendaEvent, reminderProblem } from "@/features/agenda/logique/ics";

const tz = process.env.TZ;
beforeAll(() => { process.env.TZ = "Europe/Paris"; });
afterAll(() => { process.env.TZ = tz; });

const event: AgendaEvent = {
  uid: "abc@alpisafe", title: "Col de la Vanoise", day: "2027-02-14", days: 1, start: "07:00", location: "Vanoise, France",
  description: "Une ligne", url: "https://alpisafe.example/fr/meteo", reminders: [],
};
const now = new Date("2027-01-05T10:20:30.456Z");
const lines = (patch: Partial<AgendaEvent> = {}) => buildIcs({ ...event, ...patch }, now).replace(/\r\n /g, "").split("\r\n");

describe("fichier d'agenda", () => {
  it("porte les champs obligatoires, l'heure du lieu sans fuseau et finit par CRLF", () => {
    const text = buildIcs(event, now);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
    expect(lines()).toEqual(expect.arrayContaining([
      "BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", "UID:abc@alpisafe", "DTSTAMP:20270105T102030Z",
      "DTSTART:20270214T070000", "SUMMARY:Col de la Vanoise", "LOCATION:Vanoise\\, France", "URL:https://alpisafe.example/fr/meteo", "END:VEVENT",
    ]));
    expect(lines().join("")).not.toMatch(/TZID|VALARM|DTEND/);
  });
  it("échappe barre oblique inverse, point-virgule, virgule et retour à la ligne, et retire les caractères de contrôle", () => {
    expect(lines({ title: "a\\b;c,d\r\ne\u0007f: g" })).toContain("SUMMARY:a\\\\b\\;c\\,d\\nef: g");
    // Un titre ne peut pas ouvrir une ligne à lui.
    expect(lines({ title: "x\nBEGIN:VALARM" })).not.toContain("BEGIN:VALARM");
    expect(lines({ url: "https://a.example/\r\nATTENDEE:x" }).filter((line) => line.startsWith("ATTENDEE"))).toEqual([]);
  });
  it("plie chaque ligne à 75 octets au plus, sans couper un caractère", () => {
    const title = `${"é".repeat(80)}${"🏔".repeat(30)}`;
    const text = buildIcs({ ...event, title }, now);
    for (const line of text.split("\r\n")) expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
    expect(text).not.toContain("\uFFFD");
    expect(lines({ title })).toContain(`SUMMARY:${title}`);
  });
  it("sur plusieurs jours ou sans heure, couvre des journées entières avec une fin exclue", () => {
    expect(lines({ days: 3 })).toEqual(expect.arrayContaining(["DTSTART;VALUE=DATE:20270214", "DTEND;VALUE=DATE:20270217"]));
    expect(lines({ start: "" })).toEqual(expect.arrayContaining(["DTSTART;VALUE=DATE:20270214", "DTEND;VALUE=DATE:20270215"]));
  });
  it("prend la fin annoncée quand elle suit le départ, sinon aucune", () => {
    expect(lines({ end: { day: "2027-02-14", time: "16:30" } })).toContain("DTEND:20270214T163000");
    expect(lines({ end: { day: "2027-02-14", time: "06:00" } }).join("")).not.toContain("DTEND");
  });
  const eve = { kind: "veille", time: "18:00", title: "Veille", text: "Relire" } as const;
  const morning = { kind: "matin", time: "06:00", title: "Matin", text: "Encore" } as const;
  const events = (text: string) => text.split("BEGIN:VEVENT").slice(1);
  it("fait de chaque rappel un événement à part, qui sonne à son heure", () => {
    const [outing, first, second] = events(lines({ reminders: [eve, morning] }).join("\n"));
    expect(outing).not.toContain("VALARM");
    for (const [block, uid, at, title] of [[first, "abc@alpisafe-veille", "20270213T180000", "Veille"], [second, "abc@alpisafe-matin", "20270214T060000", "Matin"]]) {
      expect(block.split("\n")).toEqual(expect.arrayContaining([`UID:${uid}`, `DTSTART:${at}`, `SUMMARY:${title}`, "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0S"]));
    }
  });
  it("met la veille d'un raid au jour d'avant, et le matin d'un départ de nuit avant le départ", () => {
    expect(lines({ days: 2, reminders: [eve] })).toContain("DTSTART:20270213T180000");
    expect(lines({ start: "00:30", reminders: [{ ...morning, time: "23:30" }] })).toContain("DTSTART:20270213T233000");
  });
  it("sans heure de départ, n'écrit pas de rappel du matin", () => {
    expect(lines({ start: "", reminders: [morning] }).join("")).not.toContain("VALARM");
  });
});

describe("heure proposée le matin", () => {
  it("vient une heure avant le départ saisi, même après minuit", () => {
    expect(morningTime("07:00")).toBe("06:00");
    expect(morningTime("00:30")).toBe("23:30");
    expect(morningTime("")).toBe("");
  });
});

describe("rappel avant de créer le fichier", () => {
  // Écrit avec son décalage : cette ligne est lue avant que `beforeAll` ne fixe le fuseau.
  const now = new Date("2027-02-13T19:00:00+01:00");
  it("signale une heure vidée ou illisible", () => {
    expect(reminderProblem("veille", "2027-02-14", "", "07:00", now)).toBe("vide");
    expect(reminderProblem("matin", "2027-02-14", "25:00", "07:00", now)).toBe("vide");
  });
  it("signale un rappel déjà passé, à l'heure de l'appareil", () => {
    expect(reminderProblem("veille", "2027-02-14", "18:00", "07:00", now)).toBe("passe");
    expect(reminderProblem("veille", "2027-02-14", "20:00", "07:00", now)).toBeNull();
    expect(reminderProblem("matin", "2027-02-14", "06:00", "07:00", now)).toBeNull();
    expect(reminderProblem("matin", "2027-02-13", "06:00", "07:00", now)).toBe("passe");
    // Départ à 0 h 30 : le rappel de 23 h 30 est celui de la veille au soir.
    expect(reminderProblem("matin", "2027-02-14", "23:30", "00:30", now)).toBeNull();
  });
});

describe("tabulation", () => {
  it("devient une espace au lieu de coller les mots", () => {
    const text = buildIcs({ uid: "a", title: "Col\tnord", day: "2027-02-14", days: 1, start: "", location: "", description: "", url: "", reminders: [] }, new Date(0));
    expect(text).toContain("SUMMARY:Col nord");
  });
});
