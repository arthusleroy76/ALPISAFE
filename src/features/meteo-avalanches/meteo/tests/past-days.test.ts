import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { fetchPastDays } from "@/features/meteo-avalanches/meteo/donnees/past-days";
import type { Level } from "@/features/meteo-avalanches/meteo/logique/levels";
import { parsePast, pastUrl, summarisePast, type PastLevel } from "@/features/meteo-avalanches/meteo/logique/past-days";

const recorded = () => JSON.parse(readFileSync("tests/fixtures/network/open-meteo-14-jours-enregistre-2026-12-28.json", "utf8"));
const levels: Level[] = [1000, 2300, 3300].map((elevation, i) => ({ role: (["low", "mid", "high"] as const)[i], lat: 45.48, lng: 6.38, elevation }));
const now = Date.parse("2026-12-28T15:00:00Z");
const zone = "Europe/Paris";

describe("les 14 derniers jours d'après le modèle", () => {
  it("demande sept variables pour 14 jours, aujourd'hui compris, soit un appel par lieu", () => {
    const query = new URL(pastUrl("https://meteo.exemple.test", levels)).searchParams;
    expect(query.get("hourly")!.split(",")).toHaveLength(7);
    expect([query.get("past_days"), query.get("forecast_days"), query.get("timezone")]).toEqual(["13", "1", "auto"]);
    expect(query.get("elevation")).toBe("1000,2300,3300");
  });

  it("compte 14 jours au fuseau du lieu et retrouve la chute du 18 au 22 à 2 300 m", () => {
    const past = parsePast(recorded(), levels)!;
    expect(past.timezone).toBe(zone);
    const summary = summarisePast(past.levels[1], past.times, zone, now);
    expect(summary.days).toHaveLength(14);
    expect([summary.days[0].key, summary.days[13].key]).toEqual(["2026-12-15", "2026-12-28"]);
    expect(Math.round(summary.snow!.total)).toBe(34);
    expect([summary.snow!.from, summary.snow!.to]).toEqual(["2026-12-18", "2026-12-22"]);
    expect(Math.round(summary.snow!.during!.speed)).toBe(84);
    expect(summary.snow!.during!.day).toBe("2026-12-19");
    expect(Math.round(summary.snow!.since!.speed)).toBe(62);
    expect(summary.nights.counted).toBe(13);
    expect(summary.missing).toBe(0);
    expect(summarisePast(past.levels[0], past.times, zone, now).snow).toBeNull();
  });

  it("compte les heures manquantes sans les remplir par zéro, ni compter une nuit qu'on ne connaît pas", () => {
    const hour = (temperature: number | null) => ({ temperature, snowfall: null, rain: null, showers: null, gusts: null, direction: null, freezing: null });
    const times = Array.from({ length: 48 }, (_, i) => Date.parse("2026-12-26T23:00:00Z") / 1000 + i * 3600);
    const level: PastLevel = { level: levels[0], cell: { lat: 45.48, lng: 6.38 }, hours: times.map(() => hour(null)) };
    const empty = summarisePast(level, times, zone, now);
    expect(empty.days[0]).toMatchObject({ snowfall: null, rain: null, min: null, max: null, gust: null, freezing: null, missing: 24 });
    expect(empty.nights).toEqual({ below: 0, counted: 0, uncounted: 1 });
    // Une seule heure froide connue dans la nuit suffit à dire qu'elle est passée sous 0 °C.
    level.hours[times.indexOf(Date.parse("2026-12-27T21:00:00Z") / 1000)] = hour(-3);
    expect(summarisePast(level, times, zone, now).nights).toEqual({ below: 1, counted: 1, uncounted: 0 });
  });

  it("s'arrête à l'heure en cours", () => {
    const past = parsePast(recorded(), levels)!;
    const today = summarisePast(past.levels[1], past.times, zone, Date.parse("2026-12-28T02:00:00Z")).days.at(-1)!;
    expect(today.hours).toBe(4);
  });

  it("dit la panne ou le quota sans rien combler", async () => {
    const provider = { enabled: true, url: "https://meteo.exemple.test" };
    const answer = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
    expect(await fetchPastDays(levels, { provider, fetcher: answer(429, {}) })).toEqual({ status: "busy" });
    expect(await fetchPastDays(levels, { provider, fetcher: answer(200, {}) })).toEqual({ status: "failed" });
    expect((await fetchPastDays(levels, { provider, fetcher: answer(200, recorded()), now: () => now })).status).toBe("ok");
  });
});
