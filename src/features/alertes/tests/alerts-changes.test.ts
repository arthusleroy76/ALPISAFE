import { describe, expect, it } from "vitest";
import { braDigest, bulletinDigest } from "@/features/alertes/logique/digest";
import type { Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";
import type { Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { ALERT_SETTINGS, checkFollow, detectChanges, forecastDayOf } from "@/features/alertes/logique/changes";
import { readFollows, type FollowEntry, type Observation } from "@/features/alertes/logique/follow-entry";
import type { Forecast, Hour } from "@/features/meteo-avalanches/meteo/logique/forecast";

const DAY = "2026-12-24";
/** Données fictives — ne pas utiliser pour une sortie. */
const bulletin = (overrides: Partial<Bulletin> = {}): Bulletin => ({
  id: "b", publishedAt: 100, validFrom: 0, validTo: 1000, nextUpdate: null, regions: ["Région Fictive"], rings: [],
  ratings: [{ level: 2, word: "limité", subdivision: "=", period: "all_day", elevation: "au-dessus de 2000 m" }],
  problems: [{ type: "wind_slab", label: "Neige soufflée", period: "all_day", elevation: "au-dessus de 2000 m", aspects: ["N", "NE"], text: "Texte fictif." }],
  ...overrides,
});
const digest = (overrides: Partial<Bulletin> = {}) => bulletinDigest(bulletin(overrides));
const rating = (level: 2 | 3, subdivision = "=", period = "all_day", elevation = "au-dessus de 2000 m") => ({ level, word: "", subdivision, period, elevation });
const problem = (overrides: Partial<Bulletin["problems"][number]> = {}) => ({ ...bulletin().problems[0], ...overrides });
const forecast = (overrides: Partial<NonNullable<Observation["forecast"]>> = {}): Observation["forecast"] => ({
  day: DAY, freezingMax: 2700, gustsMax: 40, precipitation: 2, askedAt: 1000, ...overrides,
});
const observation = (overrides: Partial<Observation> = {}): Observation => ({ bulletins: { SLF: 100 }, digests: { SLF: digest() }, forecast: forecast(), ...overrides });
/** Un bulletin SLF republié plus tard, avec ce contenu. */
const republished = (overrides: Partial<Bulletin> = {}, publishedAt = 200) =>
  observation({ bulletins: { SLF: publishedAt }, digests: { SLF: digest({ publishedAt, ...overrides }) } });
const higher = (publishedAt = 200) => republished({ ratings: [rating(3)] }, publishedAt);
const entry = (overrides: Partial<FollowEntry> = {}): FollowEntry => ({
  title: "Sortie", followedAt: 0, checkedAt: 0, observation: observation(), lastAlertDay: null, alert: null, ...overrides,
});

describe("detectChanges", () => {
  it("ne dit rien quand rien n'a bougé", () => {
    expect(detectChanges(observation(), observation())).toEqual([]);
  });

  it("ne dit rien d'un bulletin republié au contenu identique, textes mis à part", () => {
    expect(detectChanges(observation(), republished({ problems: [problem({ text: "Autre texte." })], summary: "Autre." }))).toEqual([]);
  });

  it.each([
    ["degre", { ratings: [rating(3)] }, true],
    ["degre", { ratings: [{ ...rating(2), level: 1 as const }] }, false],
    ["sous-degre", { ratings: [rating(2, "+")] }, true],
    ["sous-degre", { ratings: [rating(2, "−")] }, false],
    ["problemes", { problems: [problem({ type: "wet_snow" })] }, false],
    ["orientations", { problems: [problem({ aspects: ["N"] })] }, false],
    ["altitudes", { problems: [problem({ elevation: "au-dessus de 2400 m" })] }, false],
  ])("signale un changement de %s", (field, overrides, rose) => {
    expect(detectChanges(observation(), republished(overrides))).toEqual([{ kind: "bulletin", source: "SLF", publishedAt: 200, fields: [field], rose }]);
  });

  it("signale l'altitude d'un degré et l'évolution dans la journée", () => {
    const fields = (ratings: Bulletin["ratings"]) => detectChanges(observation(), republished({ ratings })).map((c) => c.kind === "bulletin" && c.fields);
    expect(fields([rating(2, "=", "all_day", "au-dessus de 2400 m")])).toEqual([["altitudes"]]);
    expect(fields([rating(2, "=", "earlier"), rating(2, "=", "later")])).toEqual([["evolution"]]);
  });

  it("voit monter un étage même quand le degré le plus haut ne bouge pas", () => {
    const two = (low: 2 | 3): Bulletin["ratings"] => [rating(3), rating(low, "=", "all_day", "en dessous de 2000 m")];
    const before = observation({ digests: { SLF: digest({ ratings: two(2) }) } });
    expect(detectChanges(before, republished({ ratings: two(3) }))).toMatchObject([{ fields: ["degre"], rose: true }]);
  });

  it("signale un bulletin apparu là où il n'y en avait pas", () => {
    expect(detectChanges(observation({ bulletins: {}, digests: { SLF: null } }), republished())).toEqual([
      { kind: "bulletin", source: "SLF", publishedAt: 200, fields: ["paru"], rose: true },
    ]);
  });

  it("ne dit rien d'un bulletin inconnu avant ou maintenant", () => {
    expect(detectChanges(observation({ bulletins: {}, digests: {} }), higher())).toEqual([]);
    expect(detectChanges(observation({ bulletins: {}, digests: undefined }), higher())).toEqual([]);
    expect(detectChanges(observation(), observation({ digests: {} }))).toEqual([]);
    expect(detectChanges(observation(), observation({ digests: { SLF: null } }))).toEqual([]);
  });

  it("ne répète pas le degré quand le degré du jour de la sortie est déjà annoncé", () => {
    const french = (value: 2 | 3): Observation => observation({
      bulletins: {}, digests: { "Météo-France": digest({ publishedAt: value, ratings: [rating(value)] }) },
      levels: { "Météo-France": { day: DAY, level: value, publishedAt: value } },
    });
    expect(detectChanges(french(2), french(3)).map((c) => c.kind)).toEqual(["level"]);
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
  it("même limite pour une baisse, qui attend le lendemain ; une nouvelle hausse passe", () => {
    const base = entry({ observation: withLevel(level(DAY, 2)) });
    const first = checkFollow(base, withLevel(level(DAY, 3)), { today: DAY, now: 5000 });
    expect(first.alert?.changes[0]).toMatchObject({ kind: "level", before: 2, after: 3 });
    const waits = checkFollow({ ...first, alert: null }, withLevel(level(DAY, 1)), { today: DAY, now: 6000 });
    expect(waits.alert).toBeNull();
    expect(waits.observation.levels?.["Météo-France"]?.level).toBe(3);
    expect(checkFollow(waits, withLevel(level(DAY, 4)), { today: DAY, now: 7000 }).alert?.changes).toMatchObject([{ before: 3, after: 4 }]);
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

describe("une hausse n'est jamais cachée", () => {
  const two = (morning: 2 | 3, evening: 2 | 3) => [rating(morning, "=", "earlier"), rating(evening, "=", "later")];

  it("le degré du jour de la sortie baisse, celui du bulletin monte : les deux sont dits", () => {
    const at = (day: 2 | 3, shown: 2 | 3, publishedAt: number) => observation({
      bulletins: {}, digests: { "Météo-France": digest({ publishedAt, ratings: [rating(shown)] }) },
      levels: { "Météo-France": { day: DAY, level: day, publishedAt } },
    });
    const changes = detectChanges(at(3, 2, 100), at(2, 3, 200));
    expect(changes).toMatchObject([{ kind: "level", before: 3, after: 2 }, { kind: "bulletin", fields: ["degre"], rose: true }]);
    expect(checkFollow(entry({ observation: at(3, 2, 100), lastAlertDay: DAY }), at(2, 3, 200), { today: DAY, now: 1 }).alert).not.toBeNull();
  });

  it("le matin monte alors que l'après-midi était déjà à ce degré", () => {
    const before = observation({ digests: { SLF: digest({ ratings: two(2, 3) }) } });
    expect(detectChanges(before, republished({ ratings: two(3, 3) }))).toMatchObject([{ rose: true }]);
  });

  it("une tranche d'altitude monte alors qu'une autre était déjà à ce degré", () => {
    const bands = (low: 2 | 3) => [rating(3), rating(low, "=", "all_day", "en dessous de 2000 m")];
    expect(detectChanges(observation({ digests: { SLF: digest({ ratings: bands(2) }) } }), republished({ ratings: bands(3) }))).toMatchObject([{ rose: true }]);
  });

  it("« aucun degré » vers un degré est une hausse", () => {
    const none = { level: null, word: "aucun degré publié", subdivision: "", period: "all_day", elevation: null };
    const before = observation({ digests: { SLF: digest({ ratings: [none] }) } });
    expect(detectChanges(before, republished({ ratings: [rating(3)] }))).toMatchObject([{ rose: true }]);
  });

  it("un découpage qui change sans rien monter ne passe pas la limite", () => {
    expect(detectChanges(observation(), republished({ ratings: two(2, 2) }))).toMatchObject([{ fields: ["evolution"], rose: false }]);
    const whole = [{ ...rating(2), elevation: null as unknown as string }];
    expect(detectChanges(observation({ digests: { SLF: digest({ ratings: whole }) } }), republished())).toMatchObject([{ rose: false }]);
  });

  it("la période d'un problème est comparée", () => {
    expect(detectChanges(observation(), republished({ problems: [problem({ period: "later" })] }))).toMatchObject([{ fields: ["evolution"], rose: false }]);
  });
});

describe("empreinte du bulletin français", () => {
  /** Données fictives — ne pas utiliser pour une sortie. */
  const bra = (overrides: Partial<Bra> = {}): Bra => ({
    massifId: 8, massif: "Massif fictif", amended: false, writtenAt: 1, publishedAt: 2, validTo: 3, maxLevel: 2, summary: "Fictif.",
    levels: [{ level: 2, where: "au-dessus de 2000 m", evolution: null }], aspects: ["N"], aspectsNote: "", warning: "", text: "", stability: "", trend: null,
    details: { situations: [{ type: "wind_slab", label: "neige ventée" }], quality: "", depth: null, fresh: null, weather: null, week: null },
    ...overrides,
  });
  const fields = (after: Partial<Bra>) => detectChanges(
    observation({ bulletins: {}, digests: { "Météo-France": braDigest(bra()) } }),
    observation({ bulletins: {}, digests: { "Météo-France": braDigest(bra({ publishedAt: 9, ...after })) } }),
  ).map((c) => c.kind === "bulletin" && c.fields);

  it("ignore les textes, et compare degré, évolution, problèmes, orientations et amendement", () => {
    expect(fields({ summary: "Autre.", text: "Autre." })).toEqual([]);
    expect(fields({ levels: [{ level: 2, where: "au-dessus de 2000 m", evolution: 3 }] })).toEqual([["degre", "evolution"]]);
    expect(fields({ details: { ...bra().details!, situations: [{ type: "wet_snow", label: "neige humide" }] } })).toEqual([["problemes"]]);
    expect(fields({ aspects: ["S"] })).toEqual([["orientations"]]);
    expect(fields({ amended: true })).toEqual([["amende"]]);
  });
});

describe("checkFollow", () => {
  it("garde l'état et n'alerte pas quand rien n'a changé", () => {
    const result = checkFollow(entry(), observation(), { today: DAY, now: 5000 });
    expect(result.alert).toBeNull();
    expect(result.checkedAt).toBe(5000);
  });

  it("émet une alerte, la garde et avance l'instantané", () => {
    const result = checkFollow(entry(), higher(), { today: DAY, now: 5000 });
    expect(result.alert).toMatchObject({ day: DAY, at: 5000 });
    expect(result.alert?.changes).toHaveLength(1);
    expect(result.lastAlertDay).toBe(DAY);
    expect(result.observation.bulletins.SLF).toBe(200);
  });

  const windier = (gustsMax: number) => observation({ forecast: forecast({ gustsMax }) });

  it("au plus une alerte par jour : le changement suivant du même jour attend, instantané inchangé", () => {
    const first = checkFollow(entry(), windier(100), { today: DAY, now: 5000 });
    const second = checkFollow({ ...first, alert: null }, windier(140), { today: DAY, now: 6000 });
    expect(second.alert).toBeNull();
    expect(second.observation.forecast?.gustsMax).toBe(100);
    const nextDay = checkFollow(second, windier(140), { today: "2026-12-25", now: 90_000_000 });
    expect(nextDay.alert?.changes).toMatchObject([{ kind: "forecast", before: 100, after: 140 }]);
  });

  it("une hausse de degré passe malgré l'alerte déjà émise ce jour-là", () => {
    const first = checkFollow(entry(), windier(100), { today: DAY, now: 5000 });
    const second = checkFollow(first, { ...higher(), forecast: first.observation.forecast }, { today: DAY, now: 6000 });
    expect(second.alert?.changes).toMatchObject([{ kind: "bulletin", fields: ["degre"], rose: true }]);
    expect(second.observation.digests?.SLF?.publishedAt).toBe(200);
  });

  it("garde l'alerte non lue tant qu'elle n'est pas remplacée ou fermée", () => {
    const first = checkFollow(entry(), higher(), { today: DAY, now: 5000 });
    const again = checkFollow(first, higher(), { today: "2026-12-25", now: 90_000_000 });
    expect(again.alert).toEqual(first.alert);
  });

  it("note sans alerte un bulletin republié au même contenu, jusqu'au prochain changement", () => {
    const same = checkFollow(entry(), republished(), { today: DAY, now: 5000 });
    expect(same.alert).toBeNull();
    expect(same.same).toEqual([{ source: "SLF", publishedAt: 200 }]);
    expect(checkFollow(same, republished(), { today: DAY, now: 6000 }).same).toEqual(same.same);
    expect(checkFollow(same, higher(300), { today: DAY, now: 7000 }).same).toEqual([]);
  });

  it("premier passage sur un suivi noté avant la comparaison : une dernière fois « nouvelle publication » si la date diffère", () => {
    const stored = JSON.stringify({ a: entry({ observation: { bulletins: { SLF: 100 }, forecast: null } }) });
    const old = readFollows(stored).a;
    const result = checkFollow(old, higher(), { today: DAY, now: 5000 });
    expect(result.alert?.changes).toEqual([{ kind: "bulletin", source: "SLF", publishedAt: 200 }]);
    expect(result.observation.digests?.SLF).toEqual(digest({ publishedAt: 200, ratings: [rating(3)] }));
    expect(readFollows(JSON.stringify({ a: result })).a.observation.digests).toEqual(result.observation.digests);
    expect(checkFollow(old, observation(), { today: DAY, now: 5000 }).alert).toBeNull();
    expect(checkFollow(result, higher(), { today: "2026-12-25", now: 90_000_000 }).alert).toEqual(result.alert);
  });

  it("un changement différé retire la mention « republié, mêmes champs »", () => {
    const noted = entry({ lastAlertDay: DAY, same: [{ source: "SLF", publishedAt: 100 }] });
    const deferred = checkFollow(noted, republished({ problems: [problem({ type: "wet_snow" })] }), { today: DAY, now: 5000 });
    expect(deferred.alert).toBeNull();
    expect(deferred.same ?? []).toEqual([]);
  });

  it("complète sans alerte une donnée jusque-là inconnue, et garde l'ancienne si la source manque", () => {
    const base = entry({ observation: { bulletins: {}, forecast: null } });
    const filled = checkFollow(base, observation(), { today: DAY, now: 5000 });
    expect(filled.alert).toBeNull();
    expect(filled.observation.bulletins).toEqual({ SLF: 100 });
    expect(filled.observation.digests).toEqual({ SLF: digest() });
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
