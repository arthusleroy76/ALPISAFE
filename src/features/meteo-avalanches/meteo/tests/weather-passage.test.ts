import { describe, expect, it } from "vitest";
import type { Forecast, Hour } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { passageForecast, zonedTime } from "@/features/meteo-avalanches/meteo/logique/passage";

const hour = (time: number): Hour => ({ time, temperature: -3, wind: 20, gusts: 30, direction: 300, precipitation: 0, snowfall: 0, cloud: 50, freezing: 2800, code: 2 });
/** 6 h à 12 h, heure de Paris le 6 juillet 2030 (été : UTC+2). */
const six = Date.UTC(2030, 6, 6, 4, 0) / 1000;
const forecast: Forecast = { cell: { lat: 45, lng: 6.3 }, elevation: 3000, timezone: "Europe/Paris", hours: Array.from({ length: 7 }, (_, i) => hour(six + i * 3600)) };

describe("zonedTime", () => {
  it("lit une date et une heure dans le fuseau du point, été comme hiver", () => {
    expect(zonedTime("2030-07-06", "07:00", 0, "Europe/Paris")).toBe(Date.UTC(2030, 6, 6, 5, 0) / 1000);
    expect(zonedTime("2030-01-06", "07:00", 0, "Europe/Paris")).toBe(Date.UTC(2030, 0, 6, 6, 0) / 1000);
    expect(zonedTime("2030-07-06", "07:00", 135, "Europe/Paris")).toBe(Date.UTC(2030, 6, 6, 7, 15) / 1000);
  });
  it("refuse une date ou une heure illisible", () => {
    expect(zonedTime("", "07:00", 0, "Europe/Paris")).toBeNull();
    expect(zonedTime("2030-02-31", "07:00", 0, "Europe/Paris")).toBeNull();
    expect(zonedTime("2030-07-06", "7h", 0, "Europe/Paris")).toBeNull();
  });
});

describe("la prévision à l'heure de passage", () => {
  const rows = [{ name: "Départ", minutes: 0 }, { name: "Col", minutes: 135 }, { name: "Arrivée", minutes: 600 }, { name: "Sans horaire", minutes: null }];
  it("prend l'heure de prévision la plus proche de chaque passage", () => {
    const answer = passageForecast(forecast, { date: "2030-07-06", start: "07:00", severalDays: false }, rows);
    expect(answer.status).toBe("ok");
    if (answer.status !== "ok") return;
    expect(answer.stops.map((s) => [s.name, s.hour?.time ?? null])).toEqual([
      ["Départ", six + 3600], // 7 h
      ["Col", six + 3 * 3600], // 9 h 15 → 9 h
      ["Arrivée", null], // 17 h : après la prévision
      ["Sans horaire", null],
    ]);
  });
  it("dit pourquoi une heure manque, sans rien inventer", () => {
    const answer = passageForecast(forecast, { date: "2030-07-06", start: "07:00", severalDays: false }, rows);
    if (answer.status !== "ok") throw new Error("attendu");
    expect(answer.stops[2].missing).toBe("hors-prevision");
    expect(answer.stops[3].missing).toBe("sans-horaire");
  });
  it("n'avance rien sans date, sans heure de départ ou sur plusieurs jours", () => {
    expect(passageForecast(forecast, { date: "", start: "07:00", severalDays: false }, rows)).toEqual({ status: "no-date" });
    expect(passageForecast(forecast, { date: "2030-07-06", start: "", severalDays: false }, rows)).toEqual({ status: "no-start" });
    expect(passageForecast(forecast, { date: "2030-07-06", start: "07:00", severalDays: true }, rows)).toEqual({ status: "several-days" });
  });
});
