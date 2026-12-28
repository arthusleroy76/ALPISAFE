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
    const { snow } = summary;
    if (snow.status !== "fall") throw new Error(snow.status);
    expect(snow).toMatchObject({ from: "2026-12-18", to: "2026-12-22", partial: false, started: false, ongoing: false });
    expect([Math.round(snow.total), Math.round(snow.during!.speed), snow.during!.day, Math.round(snow.since!.speed)]).toEqual([34, 84, "2026-12-19", 62]);
    expect(summary.nights.counted).toBe(13);
    expect(summary.missing).toBe(0);
    expect(summarisePast(past.levels[0], past.times, zone, now).snow).toEqual({ status: "none", partial: false });
  });

  it("compte les heures manquantes sans les remplir par zéro, ni compter une nuit qu'on ne connaît pas", () => {
    const hour = (temperature: number | null) => ({ temperature, snowfall: null, rain: null, showers: null, gusts: null, direction: null, freezing: null });
    const times = Array.from({ length: 48 }, (_, i) => Date.parse("2026-12-26T23:00:00Z") / 1000 + i * 3600);
    const level: PastLevel = { level: levels[0], cell: { lat: 45.48, lng: 6.38 }, hours: times.map(() => hour(null)) };
    const empty = summarisePast(level, times, zone, now);
    expect(empty.days[0]).toMatchObject({ snowfall: null, rain: null, min: null, max: null, gust: null, freezing: null, missing: 24 });
    expect(empty.nights).toEqual({ below: 0, counted: 0, uncounted: 1, ongoing: false });
    expect(empty.snow).toEqual({ status: "unknown" });
    // Une seule heure froide connue dans la nuit suffit à dire qu'elle est passée sous 0 °C.
    level.hours[times.indexOf(Date.parse("2026-12-27T21:00:00Z") / 1000)] = hour(-3);
    expect(summarisePast(level, times, zone, now).nights).toEqual({ below: 1, counted: 1, uncounted: 0, ongoing: false });
  });

  it("s'arrête à l'heure en cours", () => {
    const past = parsePast(recorded(), levels)!;
    const today = summarisePast(past.levels[1], past.times, zone, Date.parse("2026-12-28T02:00:00Z")).days.at(-1)!;
    expect(today.hours).toBe(4);
  });

  /** `dates` : la neige de chaque jour à midi ; `null` : aucune valeur ce jour-là. Série au décalage unique, comme le service. */
  function series(first: string, snow: Array<number | null>, offsetHours: number) {
    const start = Date.parse(`${first}T00:00:00Z`) / 1000 - offsetHours * 3600;
    const times = Array.from({ length: snow.length * 24 }, (_, i) => start + i * 3600);
    const hours = times.map((_, i) => {
      const day = snow[Math.floor(i / 24)];
      return { temperature: -2, snowfall: day === null ? null : i % 24 === 12 ? day : 0, rain: 0, showers: 0, gusts: 10, direction: 0, freezing: 900 };
    });
    return { times, level: { level: levels[0], cell: { lat: 45.48, lng: 6.38 }, hours } as PastLevel };
  }
  const summed = (first: string, snow: Array<number | null>, at: string, offset = 1) => {
    const { times, level } = series(first, snow, offset);
    return summarisePast(level, times, zone, Date.parse(at));
  };
  const dry = (n: number) => Array<number>(n).fill(0);

  it("après le changement d'heure de mars, garde 14 dates sans le jour d'une heure", () => {
    const summary = summed("2027-03-19", dry(14), "2027-04-01T10:00:00Z", 2);
    expect(summary.days).toHaveLength(14);
    expect(summary.days[0]).toMatchObject({ key: "2027-03-19", missing: 0 });
  });

  it("début novembre, compte l'heure que la série ne couvre pas le premier jour", () => {
    const summary = summed("2026-10-19", dry(14), "2026-11-01T10:00:00Z");
    expect(summary.days[0]).toMatchObject({ key: "2026-10-19", hours: 23, missing: 1 });
    expect(summary.missing).toBe(1);
  });

  it("ne lit jamais une neige absente comme zéro", () => {
    expect(summed("2026-12-15", Array(14).fill(null), "2026-12-28T15:00:00Z").snow).toEqual({ status: "unknown" });
    expect(summed("2026-12-15", [...dry(13), null], "2026-12-28T15:00:00Z").snow).toEqual({ status: "none", partial: true });
    const after = summed("2026-12-15", [...dry(5), 4, 3, ...dry(3), null, ...dry(3)], "2026-12-28T15:00:00Z").snow;
    expect(after).toMatchObject({ status: "fall", total: 7, partial: true, started: false, ongoing: false });
    const before = summed("2026-12-15", [...dry(4), null, 4, ...dry(8)], "2026-12-28T15:00:00Z").snow;
    expect(before).toMatchObject({ status: "fall", total: 4, started: true, partial: false });
  });

  it("dit qu'une chute touche le premier jour lu ou qu'elle court encore", () => {
    expect(summed("2026-12-15", [2, 3, ...dry(12)], "2026-12-28T15:00:00Z").snow).toMatchObject({ total: 5, started: true, ongoing: false });
    expect(summed("2026-12-15", [...dry(12), 2, 3], "2026-12-28T15:00:00Z").snow).toMatchObject({ total: 5, started: false, ongoing: true });
  });

  it("dit que la nuit en cours n'est pas comptée, le soir comme avant le lever", () => {
    expect(summed("2026-12-15", dry(14), "2026-12-28T20:00:00Z").nights).toMatchObject({ ongoing: true, counted: 13 });
    expect(summed("2026-12-15", dry(14), "2026-12-28T04:00:00Z").nights).toMatchObject({ ongoing: true, counted: 12 });
    expect(summed("2026-12-15", dry(14), "2026-12-28T12:00:00Z").nights.ongoing).toBe(false);
  });

  it("dit la panne ou le quota sans rien combler", async () => {
    const provider = { enabled: true, url: "https://meteo.exemple.test" };
    const answer = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
    expect(await fetchPastDays(levels, { provider, fetcher: answer(429, {}) })).toEqual({ status: "busy" });
    expect(await fetchPastDays(levels, { provider, fetcher: answer(200, {}) })).toEqual({ status: "failed" });
    expect((await fetchPastDays(levels, { provider, fetcher: answer(200, recorded()), now: () => now })).status).toBe("ok");
  });
});
