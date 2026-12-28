import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { daylight, sunTimes } from "@/features/preparation-sorties/logique/sortie/soleil";

const tz = process.env.TZ;
beforeAll(() => { process.env.TZ = "Europe/Paris"; });
afterAll(() => { process.env.TZ = tz; });

const CHAMONIX = { lat: 45.9237, lon: 6.8694 };
const clock = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const minutes = (text: string) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5));

/** Valeurs publiées par l'US Naval Observatory (aa.usno.navy.mil, lues le 28/12/2026) : lever, coucher, fin du crépuscule civil. */
const PUBLISHED = [
  ["2026-12-28", "08:14", "16:55", "17:29"],
  ["2027-06-21", "05:42", "21:27", "22:05"],
  ["2027-03-27", "06:23", "18:54", "19:24"],
  ["2027-03-28", "07:21", "19:55", "20:25"],
  ["2027-10-31", "07:11", "17:21", "17:52"],
] as const;

describe("lever, coucher et fin du crépuscule civil", () => {
  it.each(PUBLISHED)("le %s à Chamonix, à deux minutes près des valeurs publiées", (day, rise, set, dusk) => {
    const times = sunTimes(day, CHAMONIX.lat, CHAMONIX.lon);
    for (const [found, expected] of [[times.rise, rise], [times.set, set], [times.dusk, dusk]] as const) {
      expect(Math.abs(minutes(clock.format(found!)) - minutes(expected))).toBeLessThanOrEqual(2);
    }
  });
  it("ne donne rien sous la nuit polaire", () => {
    expect(sunTimes("2027-12-21", 78, 15).rise).toBeNull();
  });
});

const point = { name: "Arrivée", ...CHAMONIX };
const day = (over: Partial<{ start: string; low: number | null; high: number | null }> = {}) => ({ point, start: "09:00", low: 300, high: 360, ...over });

describe("le jour et la nuit face à l'horaire", () => {
  it("dit l'heure du soleil avec la limite de l'horizon plat, et rien de plus quand l'arrivée tombe avant", () => {
    const { lines, warnings, note } = daylight("2026-12-28", [day()]);
    expect(lines).toEqual(["Lundi 28 décembre, au point Arrivée : lever 8 h 14, coucher 16 h 55, fin du crépuscule civil 17 h 29."]);
    expect(warnings).toEqual([]);
    expect(note).toBe("Heures calculées pour un horizon plat : en montagne, le soleil peut disparaître bien plus tôt et apparaître bien plus tard.");
  });
  it("compare la durée la plus longue au coucher, puis au crépuscule", () => {
    expect(daylight("2026-12-28", [day({ low: 420, high: 480 })]).warnings).toEqual(["Arrivée estimée entre 16 h 00 et 17 h 00. Le coucher du soleil est à 16 h 55 : la durée la plus longue arrive 5 min après."]);
    expect(daylight("2026-12-28", [day({ low: 420, high: 540 })]).warnings).toEqual(["La durée la plus longue arrive après la fin du crépuscule civil (17 h 29)."]);
    expect(daylight("2026-12-28", [day({ start: "22:00" })]).warnings).toEqual(["La durée la plus longue arrive après la fin du crépuscule civil (17 h 29)."]);
  });
  it("une ligne par jour pour un raid, chaque alerte avec son jour", () => {
    const { lines, warnings } = daylight("2026-12-28", [day(), day({ low: 540, high: 600 })]);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/^Mardi 29 décembre/);
    expect(warnings).toEqual(["Jour 2 : la durée la plus longue arrive après la fin du crépuscule civil (17 h 30)."]);
  });
  it("sans départ ou sans durée, donne les heures du soleil sans comparer", () => {
    expect(daylight("2026-12-28", [day({ start: "" }), day({ high: null, low: null })]).warnings).toEqual([]);
  });
  it("sans date, le dit ; loin du fuseau de l'appareil, ne donne aucune heure", () => {
    expect(daylight("", [day()])).toMatchObject({ lines: [], missing: "Note une date pour voir le lever et le coucher du soleil." });
    expect(daylight("2026-12-28", [{ ...day(), point: { name: "Loin", lat: 28, lon: 86.9 } }])).toMatchObject({ lines: [], missing: expect.stringContaining("appareil") });
  });
});
