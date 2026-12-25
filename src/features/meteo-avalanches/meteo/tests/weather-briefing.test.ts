import { describe, expect, it } from "vitest";
import type { Forecast, Hour } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { extremes, hourDeltas, outingHours, outingWindow, phenomena, phenomenonText, samePoint, uncoveredHours, viewDay, weatherNotices } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { groupByDay, upcoming } from "@/features/meteo-avalanches/meteo/logique/forecast";

const base: Omit<Hour, "time"> = { temperature: -3, wind: 20, gusts: 30, direction: 300, precipitation: 0, snowfall: 0, cloud: 50, freezing: 2800, code: 2 };
const hour = (time: number, over: Partial<Hour> = {}): Hour => ({ time, ...base, ...over });
/** 6 h, heure de Paris le 6 juillet 2030 (été : UTC+2). */
const six = Date.UTC(2030, 6, 6, 4, 0) / 1000;
const at = (h: number) => six + (h - 6) * 3600;
const tz = "Europe/Paris";
const run = (from: number, to: number, over: Partial<Hour> = {}) => Array.from({ length: to - from + 1 }, (_, i) => hour(at(from + i), over));

describe("phénomènes écrits dans la prévision", () => {
  it("regroupe les heures contiguës de même code en une plage", () => {
    const found = phenomena([...run(6, 7), ...run(8, 14, { code: 73 }), ...run(15, 16)]);
    expect(found).toEqual([{ code: 73, label: "Neige modérée", from: at(8), to: at(14) }]);
    expect(phenomenonText(found[0], tz)).toBe("Neige modérée, de 8 h à 14 h");
  });
  it("sépare deux codes différents et une plage coupée par un trou ou une heure sans code", () => {
    const hours = [hour(at(8), { code: 71 }), hour(at(9), { code: 73 }), hour(at(10), { code: 73 }), hour(at(11), { code: null }), hour(at(12), { code: 73 }), hour(at(14), { code: 73 })];
    expect(phenomena(hours).map((p) => [p.label, p.from, p.to])).toEqual([
      ["Neige faible", at(8), at(8)], ["Neige modérée", at(9), at(10)], ["Neige modérée", at(12), at(12)], ["Neige modérée", at(14), at(14)],
    ]);
    expect(phenomenonText(phenomena(hours)[0], tz)).toBe("Neige faible, à 8 h");
  });
  it("ne compte ni ciel clair, ni nuages, ni code absent", () => {
    expect(phenomena([hour(at(6), { code: 0 }), hour(at(7), { code: 3 }), hour(at(8), { code: null })])).toEqual([]);
  });
  it("compte le brouillard, l'orage et un code non décrit", () => {
    expect(phenomena([hour(at(6), { code: 45 }), hour(at(7), { code: 95 }), hour(at(8), { code: 98 })]).map((p) => p.label)).toEqual(["Brouillard", "Orage", "Code 98 non décrit"]);
  });
  it("écrit le jour suivant quand la plage passe minuit", () => {
    const midnight = Date.UTC(2030, 6, 6, 22, 0) / 1000; // 0 h le 7 juillet, heure de Paris
    const range = phenomena([hour(midnight - 3600, { code: 61 }), hour(midnight, { code: 61 }), hour(midnight + 3600, { code: 61 })]);
    expect(range).toHaveLength(1);
    expect(phenomenonText(range[0], tz)).toBe("Pluie faible, de 23 h à 1 h (jour suivant)");
  });
  it("reste contiguë au changement d'heure", () => {
    // 31 mars 2030 : à 2 h il est 3 h. Les heures UTC se suivent d'une heure.
    const one = Date.UTC(2030, 2, 31, 0, 0) / 1000; // 1 h locale
    const range = phenomena([hour(one, { code: 73 }), hour(one + 3600, { code: 73 })]);
    expect(range).toHaveLength(1);
    expect(phenomenonText(range[0], tz)).toBe("Neige modérée, de 1 h à 3 h");
  });
});

describe("extrêmes", () => {
  const hours = [
    hour(at(6), { temperature: -2, gusts: 30, freezing: 2800, precipitation: 0.2, snowfall: 0.1 }),
    hour(at(7), { temperature: -8, gusts: 52, freezing: 2500, precipitation: 0.3, snowfall: 0.2 }),
    hour(at(8), { temperature: -4, gusts: 40, freezing: 3100, precipitation: 0.1, snowfall: 0 }),
  ];
  it("donne chaque extrême avec son heure et les cumuls", () => {
    const found = extremes(hours);
    expect(found.lowestTemperature).toEqual({ value: -8, time: at(7), missing: 0 });
    expect(found.strongestGust).toEqual({ value: 52, time: at(7), missing: 0 });
    expect(found.lowestFreezing).toEqual({ value: 2500, time: at(7), missing: 0 });
    expect(found.highestFreezing).toEqual({ value: 3100, time: at(8), missing: 0 });
    expect(found.precipitation).toEqual({ value: 0.6, missing: 0 });
    expect(found.snowfall).toEqual({ value: 0.3, missing: 0 });
  });
  it("dit non fourni quand tout manque et compte les heures sans donnée quand c'est partiel", () => {
    const partial = extremes([hour(at(6), { gusts: null, freezing: null, precipitation: null }), hour(at(7), { gusts: 10, freezing: null, precipitation: 0.5 }), hour(at(8), { gusts: null, freezing: null, precipitation: null })]);
    expect(partial.strongestGust).toEqual({ value: 10, time: at(7), missing: 2 });
    expect(partial.lowestFreezing).toEqual({ value: null, time: null, missing: 3 });
    expect(partial.highestFreezing.value).toBeNull();
    expect(partial.precipitation).toEqual({ value: 0.5, missing: 2 });
  });
  it("ne rend aucune valeur pour aucune heure", () => {
    const none = extremes([]);
    expect(none.strongestGust.value).toBeNull();
    expect(none.precipitation.value).toBeNull();
  });
  it("garde une première heure en cas d'égalité", () => {
    expect(extremes([hour(at(6), { gusts: 40 }), hour(at(7), { gusts: 40 })]).strongestGust.time).toBe(at(6));
  });
});

describe("jour affiché selon la date de la sortie", () => {
  const hours = Array.from({ length: 72 }, (_, i) => hour(Date.UTC(2030, 6, 6, 0, 0) / 1000 + i * 3600));
  const days = groupByDay(hours, tz);
  const keys = days.map((d) => d.key);
  it("affiche le jour de la sortie quand elle est dans la prévision", () => {
    const view = viewDay(days, keys[1], null);
    expect(view.status === "shown" && [view.day.key, view.relation]).toEqual([keys[1], "outing"]);
  });
  it("suit un changement de date tout de suite", () => {
    const view = viewDay(days, keys[2], { key: keys[0], date: keys[1] });
    expect(view.status === "shown" && [view.day.key, view.relation]).toEqual([keys[2], "outing"]);
  });
  it("respecte le choix d'un autre jour fait pour cette date et dit que ce n'est pas le jour de la sortie", () => {
    const view = viewDay(days, keys[1], { key: keys[0], date: keys[1] });
    expect(view.status === "shown" && [view.day.key, view.relation]).toEqual([keys[0], "other"]);
  });
  it("n'affiche aucun jour quand la date est hors de la prévision, jusqu'à un choix de la personne", () => {
    expect(viewDay(days, "2030-01-01", null)).toEqual({ status: "outside", date: "2030-01-01" });
    expect(viewDay(days, "2031-01-01", { key: keys[0], date: "2030-01-01" })).toEqual({ status: "outside", date: "2031-01-01" });
    const view = viewDay(days, "2030-01-01", { key: keys[2], date: "2030-01-01" });
    expect(view.status === "shown" && [view.day.key, view.relation]).toEqual([keys[2], "other"]);
  });
  it("sans date de sortie, premier jour, et le dit", () => {
    for (const date of ["", "2030-13-40", "demain"]) {
      const view = viewDay(days, date, null);
      expect(view.status === "shown" && [view.day.key, view.relation]).toEqual([keys[0], "no-date"]);
    }
  });
  it("sans jour à venir, rien", () => {
    expect(viewDay([], "2030-07-06", null)).toEqual({ status: "empty" });
  });
});

describe("heures de la sortie", () => {
  const input = { date: "2030-07-06", start: "07:00", severalDays: false };
  const rows = [{ name: "Départ", minutes: 0 }, { name: "Col", minutes: 135 }, { name: "Arrivée", minutes: 260 }];
  it("va du départ à l'arrivée estimés", () => {
    expect(outingWindow(tz, { input, rows })).toEqual({ from: at(7), to: at(7) + 260 * 60 });
  });
  it("manque quand la date, le départ, l'horaire ou le jour unique manquent", () => {
    expect(outingWindow(tz, null)).toBeNull();
    expect(outingWindow(tz, { input: { ...input, date: "" }, rows })).toBeNull();
    expect(outingWindow(tz, { input: { ...input, start: "" }, rows })).toBeNull();
    expect(outingWindow(tz, { input: { ...input, severalDays: true }, rows })).toBeNull();
    expect(outingWindow(tz, { input, rows: rows.map((r) => ({ ...r, minutes: null })) })).toBeNull();
  });
  it("prend les heures les plus proches du départ et de l’arrivée", () => {
    const window = outingWindow(tz, { input, rows })!;
    expect(outingHours(run(5, 14), window).map((h) => h.time)).toEqual([at(7), at(8), at(9), at(10), at(11)]);
    expect(outingHours(run(5, 14), null)).toEqual(run(5, 14));
  });
});

describe("écart avec l'heure choisie juste avant", () => {
  it("écrit la valeur et l'écart", () => {
    const deltas = hourDeltas(hour(at(9), { gusts: 42, temperature: -5 }), hour(at(8), { gusts: 30, temperature: -5 }), tz);
    expect(deltas.find((d) => d.id === "gusts")?.text).toBe("Rafales 42 km/h, 12 de plus qu’à 8 h");
    expect(deltas.find((d) => d.id === "temperature")?.text).toBe("Température −5 °C, comme à 8 h");
  });
  it("dit moins, les dixièmes et les unités de précipitation", () => {
    const deltas = hourDeltas(hour(at(9), { temperature: -9, precipitation: 0.4 }), hour(at(8), { temperature: -5, precipitation: 0.1 }), tz);
    expect(deltas.find((d) => d.id === "temperature")?.text).toBe("Température −9 °C, 4 de moins qu’à 8 h");
    expect(deltas.find((d) => d.id === "precipitation")?.text).toBe("Précipitations 0,4 mm, 0,3 de plus qu’à 8 h");
  });
  it("garde n. f. sans jamais le prendre pour zéro", () => {
    const deltas = hourDeltas(hour(at(9), { gusts: null }), hour(at(8), { gusts: 30, freezing: null }), tz);
    expect(deltas.find((d) => d.id === "gusts")?.text).toBe("Rafales n. f. à 9 h, écart non calculable");
    const other = hourDeltas(hour(at(9), { freezing: 2000 }), hour(at(8), { freezing: null }), tz);
    expect(other.find((d) => d.id === "freezing")?.text.replace(/\s/g, " ")).toBe("Isotherme 0 °C 2 000 m, écart non calculable : n. f. à 8 h");
  });
});

describe("alertes de la prévision", () => {
  const now = Date.UTC(2030, 6, 6, 4, 0);
  const forecast: Forecast = { cell: { lat: 46, lng: 9.6 }, elevation: 3000, timezone: tz, hours: Array.from({ length: 72 }, (_, i) => hour(six + i * 3600, i >= 2 && i <= 8 ? { code: 73 } : {})) };
  const point = { lat: 46, lng: 9.6 };
  const shown = { forecast, askedAt: now, point };
  const input = { step: "idle" as const, shown, point, now, outingDate: "", passage: null };
  const ids = (list: { id: string }[]) => list.map((n) => n.id);

  it("ne rend rien quand rien n'a été demandé", () => {
    expect(weatherNotices({ ...input, shown: null })).toEqual([]);
    expect(weatherNotices({ ...input, shown: null, point: null })).toEqual([]);
  });
  it("rend une prévision à jour sans alerte", () => {
    expect(weatherNotices(input)).toEqual([]);
  });
  it("dit la panne et le quota", () => {
    expect(weatherNotices({ ...input, shown: null, step: "failed" }).map((n) => [n.id, n.text])).toEqual([["failed", expect.stringContaining("ne répond pas")]]);
    expect(weatherNotices({ ...input, shown: null, step: "busy" })[0].text).toContain("Trop de demandes");
  });
  it("dit une prévision ancienne et celle d'un autre point", () => {
    expect(ids(weatherNotices({ ...input, now: now + 3 * 3_600_000 + 60_000 }))).toEqual(["stale"]);
    expect(weatherNotices({ ...input, now: now + 3 * 3_600_000 + 60_000 })[0].text).toContain("plus de trois heures");
    const other = weatherNotices({ ...input, point: { lat: 46.5, lng: 9.6 } });
    expect(ids(other)).toEqual(["other-point"]);
    expect(other[0].text).toContain("point précédent");
  });
  it("traite deux coordonnées de même arrondi comme le même point", () => {
    expect(samePoint({ lat: 46.00001, lng: 9.6 }, { lat: 46, lng: 9.6 })).toBe(true);
    expect(samePoint({ lat: 46.001, lng: 9.6 }, { lat: 46, lng: 9.6 })).toBe(false);
  });
  it("dit une date de sortie hors de la prévision avec la période couverte", () => {
    const outside = weatherNotices({ ...input, outingDate: "2030-07-20" });
    expect(ids(outside)).toEqual(["outside"]);
    expect(outside[0].text).toContain("20/07");
    expect(outside[0].text).toContain("06/07");
    expect(ids(weatherNotices({ ...input, outingDate: "2030-07-07" }))).toEqual([]);
    expect(ids(weatherNotices({ ...input, outingDate: "2030-07-05" }))).toEqual(["outside"]);
  });
  it("dit une prévision dépassée", () => {
    expect(ids(weatherNotices({ ...input, now: now + 10 * 86_400_000 })).includes("over")).toBe(true);
  });
  it("écrit les phénomènes des heures de la sortie", () => {
    const passage = { input: { date: "2030-07-06", start: "08:00", severalDays: false }, rows: [{ name: "Départ", minutes: 0 }, { name: "Arrivée", minutes: 300 }] };
    const found = weatherNotices({ ...input, outingDate: "2030-07-06", passage });
    expect(found.map((n) => n.text)).toEqual(["Dans la prévision, de 8 h à 13 h : neige modérée"]);
    expect(found[0].id).toBe("phenomenon");
  });
  it("réunit tous les phénomènes en une alerte : le premier, souvent le plus faible, ne cache pas les suivants", () => {
    const passage = { input: { date: "2030-07-06", start: "08:00", severalDays: false }, rows: [{ name: "Départ", minutes: 0 }, { name: "Arrivée", minutes: 300 }] };
    const codes = [71, 73, 86, 73, 86];
    const start = forecast.hours.findIndex((hour) => hour.time >= Date.parse("2030-07-06T06:00:00Z") / 1000);
    const hours = forecast.hours.map((hour, index) => (codes[index - start] === undefined ? hour : { ...hour, code: codes[index - start] }));
    const found = weatherNotices({ ...input, shown: { ...input.shown, forecast: { ...forecast, hours } }, outingDate: "2030-07-06", passage });
    expect(ids(found)).toEqual(["phenomenon"]);
    expect(found[0].text).toContain("neige faible, neige modérée, averses de neige fortes");
    expect(found[0].text.match(/neige modérée/g)).toHaveLength(1);
  });
  it("n'écrit pas de phénomène sans horaire, ni pour une prévision d'un autre point", () => {
    expect(weatherNotices({ ...input, outingDate: "2030-07-06" })).toEqual([]);
    const passage = { input: { date: "2030-07-06", start: "08:00", severalDays: false }, rows: [{ name: "Départ", minutes: 0 }, { name: "Arrivée", minutes: 300 }] };
    expect(ids(weatherNotices({ ...input, point: { lat: 47, lng: 9.6 }, outingDate: "2030-07-06", passage }))).toEqual(["other-point"]);
  });
  it("garde un point proche pour utiliser upcoming sans casser", () => {
    expect(upcoming(forecast.hours, now).length).toBeGreaterThan(0);
  });
});

describe("couverture des heures de la sortie", () => {
  const bare = (h: number) => hour(h * 3600);
  const window = { from: 10 * 3600, to: 13 * 3600 };
  it("dit combien d'heures de la sortie la prévision ne donne pas", () => {
    expect(uncoveredHours([10, 11, 12, 13].map((h) => bare(h)), window)).toBe(0);
    expect(uncoveredHours([12, 13, 14].map((h) => bare(h)), window)).toBe(2);
    expect(uncoveredHours([20, 21].map((h) => bare(h)), window)).toBe(4);
  });
  it("le signale dans les alertes, et se tait quand tout est couvert", () => {
    const passage = { input: { date: "2030-07-06", start: "07:00", severalDays: false }, rows: [{ name: "Départ", minutes: 0 }, { name: "Arrivée", minutes: 240 }] };
    const ids = (hours: Hour[]) => {
      const point = { lat: 45, lng: 6 };
      const forecast: Forecast = { cell: point, elevation: 2000, timezone: tz, hours };
      return weatherNotices({ step: "idle", shown: { forecast, askedAt: at(5) * 1000, point }, point, now: at(5) * 1000, outingDate: "2030-07-06", passage }).map((n) => n.id);
    };
    expect(ids(run(6, 9))).toContain("partial");
    expect(ids(run(6, 14))).not.toContain("partial");
  });
});
