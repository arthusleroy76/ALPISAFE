import { describe, expect, it } from "vitest";
import { ALERT_SETTINGS, checkFollow, detectChanges, forecastDayOf, readFollows, type FollowEntry, type Observation } from "@/features/alertes/logique/changes";
import type { Forecast, Hour } from "@/features/meteo-avalanches/meteo/logique/forecast";

const DAY = "2026-12-24";
const forecast = (overrides: Partial<NonNullable<Observation["forecast"]>> = {}): Observation["forecast"] => ({
  day: DAY, freezingMax: 2700, gustsMax: 40, precipitation: 2, askedAt: 1000, ...overrides,
});
const observation = (overrides: Partial<Observation> = {}): Observation => ({ bulletins: { SLF: 100 }, forecast: forecast(), ...overrides });
const entry = (overrides: Partial<FollowEntry> = {}): FollowEntry => ({
  title: "Sortie", followedAt: 0, checkedAt: 0, observation: observation(), lastAlertDay: null, alert: null, ...overrides,
});

describe("detectChanges", () => {
  it("ne dit rien quand rien n'a bougé", () => {
    expect(detectChanges(observation(), observation())).toEqual([]);
  });

  it("signale un bulletin dont la date de publication a changé, avec sa source et sa date", () => {
    const changes = detectChanges(observation(), observation({ bulletins: { SLF: 200 } }));
    expect(changes).toEqual([{ kind: "bulletin", source: "SLF", publishedAt: 200 }]);
  });

  it("signale un bulletin apparu après une réponse sans bulletin pour la zone", () => {
    expect(detectChanges(observation({ bulletins: { SLF: null } }), observation({ bulletins: { SLF: 300 } }))).toHaveLength(1);
  });

  it("ne dit rien d'un bulletin inconnu avant ou maintenant (source en panne, zone non couverte)", () => {
    expect(detectChanges(observation({ bulletins: {} }), observation({ bulletins: { SLF: 300 } }))).toEqual([]);
    expect(detectChanges(observation(), observation({ bulletins: {} }))).toEqual([]);
    expect(detectChanges(observation(), observation({ bulletins: { SLF: null } }))).toEqual([]);
  });

  it("applique les seuils : en dessous rien, au seuil un changement", () => {
    const { freezingMeters, gustsKmH, precipitationMm } = ALERT_SETTINGS;
    expect(detectChanges(observation(), observation({ forecast: forecast({ freezingMax: 2700 + freezingMeters - 1, gustsMax: 40 + gustsKmH - 1, precipitation: 2 + precipitationMm - 1 }) }))).toEqual([]);
    const changes = detectChanges(observation(), observation({ forecast: forecast({ freezingMax: 2700 - freezingMeters, gustsMax: 40 + gustsKmH, precipitation: 2 + precipitationMm }) }));
    expect(changes.map((c) => (c.kind === "forecast" ? c.metric : c.kind))).toEqual(["freezing", "gusts", "precipitation"]);
    expect(changes[0]).toMatchObject({ before: 2700, after: 2700 - freezingMeters, day: DAY, askedAt: 1000 });
  });

  it("ne compare pas une valeur manquante ni deux jours différents", () => {
    expect(detectChanges(observation(), observation({ forecast: forecast({ freezingMax: null, gustsMax: null, precipitation: null }) }))).toEqual([]);
    expect(detectChanges(observation({ forecast: null }), observation({ forecast: forecast({ gustsMax: 200 }) }))).toEqual([]);
    expect(detectChanges(observation(), observation({ forecast: forecast({ day: "2026-12-25", gustsMax: 200 }) }))).toEqual([]);
  });
});

describe("niveau du bulletin français", () => {
  const level = (day: string, value: number | null, publishedAt: number | null = 10) => ({ "Météo-France": { day, level: value, publishedAt } });
  const withLevel = (levels: Observation["levels"]) => observation({ levels });

  it("signale une hausse et une baisse du niveau pour le même jour", () => {
    expect(detectChanges(withLevel(level(DAY, 2)), withLevel(level(DAY, 3, 20)))).toEqual([{ kind: "level", source: "Météo-France", day: DAY, before: 2, after: 3, publishedAt: 20 }]);
    expect(detectChanges(withLevel(level(DAY, 3)), withLevel(level(DAY, 2)))).toHaveLength(1);
  });
  it("ne dit rien d'un niveau inchangé, d'un autre jour, ou inconnu avant ou maintenant", () => {
    expect(detectChanges(withLevel(level(DAY, 3)), withLevel(level(DAY, 3, 99)))).toEqual([]);
    expect(detectChanges(withLevel(level(DAY, 2)), withLevel(level("2026-12-25", 4)))).toEqual([]);
    expect(detectChanges(withLevel(level(DAY, null)), withLevel(level(DAY, 4)))).toEqual([]);
    expect(detectChanges(withLevel(undefined), withLevel(level(DAY, 4)))).toEqual([]);
    expect(detectChanges(withLevel(level(DAY, 2)), withLevel({}))).toEqual([]);
  });
  it("même limite : une alerte par jour, l'instantané n'avance pas quand elle attend", () => {
    const base = entry({ observation: withLevel(level(DAY, 2)!) });
    const first = checkFollow(base, withLevel(level(DAY, 3)), { today: DAY, now: 5000 });
    expect(first.alert?.changes[0]).toMatchObject({ kind: "level", before: 2, after: 3 });
    const waits = checkFollow({ ...first, alert: null }, withLevel(level(DAY, 4)), { today: DAY, now: 6000 });
    expect(waits.alert).toBeNull();
    expect(waits.observation.levels?.["Météo-France"]?.level).toBe(3);
  });
  it("le stockage relit le niveau, le massif et le changement ; ignore un massif abîmé", () => {
    const stored = JSON.stringify({ a: { ...entry({ observation: withLevel(level(DAY, 2)), massif: 8, alert: { day: DAY, at: 1, changes: [{ kind: "level", source: "Météo-France", day: DAY, before: 2, after: 3, publishedAt: 5 }] } }) }, b: { ...entry(), massif: "huit" } });
    const read = readFollows(stored);
    expect(read.a.massif).toBe(8);
    expect(read.a.observation.levels?.["Météo-France"]).toEqual({ day: DAY, level: 2, publishedAt: 10 });
    expect(read.a.alert?.changes).toHaveLength(1);
    expect(read.b.massif ?? null).toBeNull();
  });
});

describe("checkFollow", () => {
  it("garde l'état et n'alerte pas quand rien n'a changé", () => {
    const result = checkFollow(entry(), observation(), { today: DAY, now: 5000 });
    expect(result.alert).toBeNull();
    expect(result.checkedAt).toBe(5000);
  });

  it("émet une alerte, la garde et avance l'instantané", () => {
    const result = checkFollow(entry(), observation({ bulletins: { SLF: 200 } }), { today: DAY, now: 5000 });
    expect(result.alert).toMatchObject({ day: DAY, at: 5000 });
    expect(result.alert?.changes).toHaveLength(1);
    expect(result.lastAlertDay).toBe(DAY);
    expect(result.observation.bulletins.SLF).toBe(200);
  });

  it("au plus une alerte par jour : le changement suivant du même jour attend, instantané inchangé", () => {
    const first = checkFollow(entry(), observation({ bulletins: { SLF: 200 } }), { today: DAY, now: 5000 });
    const second = checkFollow({ ...first, alert: null }, observation({ bulletins: { SLF: 300 } }), { today: DAY, now: 6000 });
    expect(second.alert).toBeNull();
    expect(second.observation.bulletins.SLF).toBe(200);
    const nextDay = checkFollow({ ...second }, observation({ bulletins: { SLF: 300 } }), { today: "2026-12-25", now: 90_000_000 });
    expect(nextDay.alert?.changes).toEqual([{ kind: "bulletin", source: "SLF", publishedAt: 300 }]);
  });

  it("garde l'alerte non lue tant qu'elle n'est pas remplacée ou fermée", () => {
    const first = checkFollow(entry(), observation({ bulletins: { SLF: 200 } }), { today: DAY, now: 5000 });
    const again = checkFollow(first, observation({ bulletins: { SLF: 200 } }), { today: "2026-12-25", now: 90_000_000 });
    expect(again.alert).toEqual(first.alert);
  });

  it("complète sans alerte une donnée jusque-là inconnue, et garde l'ancienne si la source manque", () => {
    const base = entry({ observation: { bulletins: {}, forecast: null } });
    const filled = checkFollow(base, observation(), { today: DAY, now: 5000 });
    expect(filled.alert).toBeNull();
    expect(filled.observation.bulletins).toEqual({ SLF: 100 });
    const missing = checkFollow(entry(), { bulletins: {}, forecast: null }, { today: DAY, now: 5000 });
    expect(missing.observation).toEqual(observation());
  });
});

describe("forecastDayOf", () => {
  const hour = (time: number, overrides: Partial<Hour> = {}): Hour => ({ time, temperature: 0, wind: 10, gusts: 30, direction: 0, precipitation: 1, snowfall: 0, cloud: 0, freezing: 2500, code: 0, ...overrides });
  const base = Date.UTC(2026, 11, 24, 6) / 1000;
  const data: Forecast = {
    cell: { lat: 45, lng: 6 }, elevation: 2000, timezone: "Europe/Paris",
    hours: [hour(base), hour(base + 3600, { gusts: 55, freezing: 2900, precipitation: 3 }), hour(base + 7200, { freezing: null }), hour(base + 86_400, { gusts: 99 })],
  };

  it("résume le jour demandé : maximums et cumul", () => {
    expect(forecastDayOf(data, DAY, 7)).toEqual({ day: DAY, freezingMax: 2900, gustsMax: 55, precipitation: 5, askedAt: 7 });
  });

  it("rend null un jour absent de la prévision", () => {
    expect(forecastDayOf(data, "2026-12-30", 7)).toBeNull();
    expect(forecastDayOf(data, "", 7)).toBeNull();
  });

  it("laisse vide une variable que le modèle ne donne pas", () => {
    const bare: Forecast = { ...data, hours: data.hours.map((h) => ({ ...h, freezing: null, gusts: null, precipitation: null })) };
    expect(forecastDayOf(bare, DAY, 7)).toEqual({ day: DAY, freezingMax: null, gustsMax: null, precipitation: null, askedAt: 7 });
  });
});

describe("readFollows", () => {
  it("relit un stockage valide et écarte tout ce qui est abîmé", () => {
    const stored = JSON.stringify({ a: entry(), b: { title: 3 }, c: null });
    expect(Object.keys(readFollows(stored))).toEqual(["a"]);
  });
  it("rend vide sur du texte absent ou illisible", () => {
    expect(readFollows(null)).toEqual({});
    expect(readFollows("{pas du json")).toEqual({});
    expect(readFollows("[]")).toEqual({});
  });
});
