import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { daySummary, forecastDates, highestPoint, lengthOf, routeKey, toggleSelection } from "@/features/itineraires/logique/route-compare";
import { parseC2cRoute, type RouteDetails, type RouteSummary } from "@/features/itineraires/logique/c2c";
import type { LevelHour } from "@/features/meteo-avalanches/meteo/logique/levels";

const route = (id: number, source: "c2c" | "osm" = "c2c") => ({ source, id, name: `Voie ${id}` }) as RouteSummary;
const fixture = (name: string): unknown => JSON.parse(readFileSync(`tests/fixtures/routes/${name}.json`, "utf8"));

describe("sélection", () => {
  it("garde l'ordre des choix, et retire un itinéraire recoché", () => {
    let chosen = toggleSelection([], route(2));
    chosen = toggleSelection(chosen, route(1));
    chosen = toggleSelection(chosen, route(3));
    expect(chosen.map((r) => r.id)).toEqual([2, 1, 3]);
    expect(toggleSelection(chosen, route(1)).map((r) => r.id)).toEqual([2, 3]);
  });

  it("refuse le cinquième", () => {
    const four = [1, 2, 3, 4].map((id) => route(id));
    expect(toggleSelection(four, route(5))).toBe(four);
  });

  it("ne confond pas deux sources au même numéro", () => {
    expect(routeKey(route(7, "c2c"))).not.toBe(routeKey(route(7, "osm")));
    expect(toggleSelection([route(7)], route(7, "osm"))).toHaveLength(2);
  });
});

describe("faits en plus de la fiche camptocamp", () => {
  it("lit la longueur et les orientations, sans rien inventer", () => {
    const raw = fixture("c2c-itineraire") as Record<string, unknown>;
    const read = parseC2cRoute(raw, null)!;
    expect(read.lengthM).toBe(13000);
    expect(read.orientations).toEqual([]);
    expect(parseC2cRoute({ ...raw, orientations: ["NW", "S", "vers le bas"], route_length: "loin" }, null)).toMatchObject({ orientations: ["S", "NW"], lengthM: null });
  });
});

describe("longueur", () => {
  const line = [[{ lat: 45, lon: 6 }, { lat: 45.01, lon: 6 }]];
  const details = (more: Partial<RouteDetails & { cut: boolean }>) => ({ source: "c2c", segments: line, ...more }) as RouteDetails & { cut?: boolean };

  it("calcule sur un tracé entier, et garde à côté la valeur annoncée", () => {
    expect(lengthOf(details({ lengthM: 13000 }))).toMatchObject({ from: "trace", partial: false, announced: 13000 });
  });

  it("tracé coupé : la valeur annoncée par la source", () => {
    expect(lengthOf(details({ lengthM: 13000, cut: true }))).toEqual({ meters: 13000, from: "source", partial: false, announced: 13000 });
  });

  it("la calcule depuis le tracé quand la source se tait, et dit qu'un tracé coupé est partiel", () => {
    const computed = lengthOf(details({ source: "osm", cut: true }))!;
    expect(computed).toMatchObject({ from: "trace", partial: true });
    expect(computed.meters).toBeGreaterThan(1000);
    expect(computed.meters).toBeLessThan(1200);
  });

  it("sans longueur ni tracé : rien", () => {
    expect(lengthOf(details({ segments: [] }))).toBeNull();
  });
});

describe("point haut", () => {
  const lines = [[{ lat: 45, lon: 6 }, { lat: 45.1, lon: 6.1 }], [{ lat: 45.2, lon: 6.2 }]];

  it("prend le point le plus haut du relief, toutes lignes confondues", () => {
    expect(highestPoint(lines, [[1000, 1500], [2400]])).toEqual({ lat: 45.2, lng: 6.2, elevation: 2400, partial: false });
  });

  it("dit quand des altitudes manquent", () => {
    expect(highestPoint(lines, [[1000, null], [900]])).toEqual({ lat: 45, lng: 6, elevation: 1000, partial: true });
  });

  it("sans aucune altitude : rien", () => {
    expect(highestPoint(lines, [[null, null], [null]])).toBeNull();
  });
});

describe("journée au point haut", () => {
  const hour = (more: Partial<LevelHour>): LevelHour => ({ temperature: null, wind: null, gusts: null, precipitation: null, snowfall: null, freezing: null, snowDepth: null, ...more });
  // 23 h le 23 puis les premières heures du 24, heure de Paris.
  const start = Date.parse("2026-12-23T23:00:00+01:00") / 1000;
  const times = Array.from({ length: 25 }, (_, i) => start + i * 3600);
  const hours = times.map((_, i) => hour({ temperature: i - 5, gusts: i, precipitation: 0.5, snowfall: i === 0 ? 9 : 0.25, snowDepth: i === 13 ? 62 : 10 }));

  it("ne prend que les heures du jour demandé, dans le fuseau du point", () => {
    expect(daySummary(times, hours, "Europe/Paris", "2026-12-24")).toEqual({
      hours: 24, temperature: { min: -4, max: 19 }, gustsMax: 24, precipitation: 12, snowfall: 6, freezing: null, snowDepthNoon: 62,
      counts: { temperature: 24, gusts: 24, precipitation: 24, snowfall: 24, freezing: 0 },
    });
  });

  it("une valeur jamais donnée reste absente, jamais zéro", () => {
    expect(daySummary(times, times.map(() => hour({})), "Europe/Paris", "2026-12-24")).toEqual({
      hours: 24, temperature: null, gustsMax: null, precipitation: null, snowfall: null, freezing: null, snowDepthNoon: null,
      counts: { temperature: 0, gusts: 0, precipitation: 0, snowfall: 0, freezing: 0 },
    });
  });

  it("compte les heures données pour chaque valeur à part", () => {
    const gappy = times.map((_, i) => hour({ temperature: 1, precipitation: i < 7 ? 1 : null }));
    const day = daySummary(times, gappy, "Europe/Paris", "2026-12-24")!;
    expect(day.counts).toMatchObject({ temperature: 24, precipitation: 6 });
    expect(day.precipitation).toBe(6);
  });

  it("un jour hors de la prévision : rien", () => {
    expect(daySummary(times, hours, "Europe/Paris", "2027-01-10")).toBeNull();
  });

  it("propose sept jours à partir d'aujourd'hui", () => {
    const dates = forecastDates(Date.parse("2026-12-30T23:30:00Z"));
    expect(dates).toHaveLength(7);
    expect(dates[0]).toBe("2026-12-31");
    expect(dates[6]).toBe("2027-01-06");
  });
});
