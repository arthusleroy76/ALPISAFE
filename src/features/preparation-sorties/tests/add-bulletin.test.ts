import { describe, expect, it } from "vitest";
import { bulletinPlan, replaceBulletin, type BulletinPlan } from "@/features/preparation-sorties/logique/parcours/add-bulletin";
import { newDraft, withContent, withPlace, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace, WeatherCopy } from "@/features/preparation-sorties/logique/parcours/prep";
import { copyForDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import type { Forecast } from "@/features/meteo-avalanches/meteo/logique/forecast";

const NOW = new Date(2026, 11, 23, 9, 0);
const PLACE: PrepPlace = { kind: "massif", name: "Vanoise", where: "France", lat: 45.4, lng: 6.8, zoom: 10, source: "alpisafe", url: null };
const COPY: WeatherCopy = { runAt: null, elevation: 2000, timezone: "Europe/Paris", slots: [] };
const draft = () => newDraft(PLACE, NOW, "s1");
const asked = (plan: BulletinPlan) => plan as Extract<BulletinPlan, { status: "ask" }>;

describe("quel jour demander pour une sortie enregistrée", () => {
  it("sans date : aujourd’hui, au lieu de la sortie", () => {
    expect(bulletinPlan(draft(), NOW)).toEqual({ status: "ask", day: "2026-12-23", point: { lat: 45.4, lng: 6.8 }, place: "45.4000,6.8000", when: "" });
  });
  it("avec une date à portée : ce jour", () => {
    expect(bulletinPlan(withWhen(draft(), { date: "2026-12-29" }), NOW)).toMatchObject({ status: "ask", day: "2026-12-29", when: "2026-12-29" });
  });
  it("avec une période : son premier jour à venir", () => {
    expect(bulletinPlan(withWhen(draft(), { period: { from: "2026-12-20", to: "2026-12-26" } }), NOW)).toMatchObject({ day: "2026-12-23" });
    expect(bulletinPlan(withWhen(draft(), { period: { from: "2026-12-27", to: "2027-01-03" } }), NOW)).toMatchObject({ day: "2026-12-27" });
  });
  it("date passée ou au-delà de sept jours : aucune demande", () => {
    expect(bulletinPlan(withWhen(draft(), { date: "2026-12-22" }), NOW)).toEqual({ status: "past" });
    expect(bulletinPlan(withWhen(draft(), { date: "2026-12-30" }), NOW)).toEqual({ status: "beyond", readableFrom: "2026-12-24" });
    expect(bulletinPlan(withWhen(draft(), { period: { from: "2027-01-10", to: "2027-01-12" } }), NOW)).toMatchObject({ status: "beyond" });
  });
  it("sans lieu : rien à demander", () => {
    const outing = draft();
    expect(bulletinPlan({ ...outing, prep: { ...outing.prep!, place: null } }, NOW)).toEqual({ status: "no-place" });
  });
});

describe("remplacer le bulletin gardé", () => {
  const dated = withWhen(draft(), { date: "2026-12-24" });
  const noted = withContent(dated, "meteo", { prep: { weather: { read: null, note: "Le vent au col" } } });
  const plan = asked(bulletinPlan(noted, NOW));

  it("écrit l’heure, le jour et la copie, et garde la note", () => {
    const next = replaceBulletin(noted, plan, 1000, COPY)!;
    expect(next.prep!.weather).toEqual({ read: { askedAt: 1000, day: "2026-12-24", copy: COPY }, note: "Le vent au col" });
    expect(next.prep!.basis.meteo).toMatchObject({ place: "45.4000,6.8000", when: "2026-12-24" });
  });
  it("refuse quand le lieu ou la date a changé depuis la demande", () => {
    expect(replaceBulletin(withPlace(noted, { ...PLACE, lat: 46 }), plan, 1000, COPY)).toBeNull();
    expect(replaceBulletin(withWhen(noted, { date: "2026-12-25" }), plan, 1000, COPY)).toBeNull();
  });
});

describe("copie du jour voulu", () => {
  const forecast: Forecast = {
    cell: { lat: 45.4, lng: 6.8 }, elevation: 2100, timezone: "Europe/Paris",
    hours: [{ time: Date.parse("2026-12-23T12:00:00Z") / 1000, temperature: -3, wind: null, gusts: null, direction: null, precipitation: null, snowfall: null, cloud: null, freezing: null, code: null }],
  };
  const answer = { forecast, askedAt: NOW.getTime(), runs: { dwd_icon_d2_ruc_native: null, dwd_icon_d2_native: null, dwd_icon_eu_native: null, dwd_icon_global_native: null } };

  it("rend les créneaux du jour lu, et rien pour un jour absent de la réponse", () => {
    expect(copyForDay(answer, "2026-12-23")?.slots).toHaveLength(4);
    expect(copyForDay(answer, "2026-12-24")).toBeNull();
  });
});
