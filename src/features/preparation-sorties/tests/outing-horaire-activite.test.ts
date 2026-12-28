import { describe, expect, it } from "vitest";
import type { TrackPoint, TrackSegment } from "@/shared/gpx/types";
import { computeStats } from "@/shared/trace/stats";
import { buildSchedule, DEFAULT_PACE, DEFAULT_TIMING, durationRange, estimate, formatDuration, passageRange } from "@/features/preparation-sorties/logique/sortie/schedule";
import { ruleLines } from "@/features/preparation-sorties/logique/sortie/schedule-rules";

const p = (lat: number, ele: number): TrackPoint => ({ lat, lon: 6, ele, time: null });
const seg = (...points: TrackPoint[]): TrackSegment => ({ source: "track", name: null, points });
/** Un degré de latitude vaut 111,195 km avec le rayon employé par `haversineM` : 6 km montent, 6 km redescendent. */
const KM6 = 6000 / 111_194.93;
const thereAndBack = [seg(p(45, 1000), p(45 + KM6, 2200), p(45, 1000))];
const h = (hours: number, minutes = 0) => hours * 60 + minutes;

describe("ski de randonnée : Club alpin allemand, hiver", () => {
  const plan = buildSchedule(thereAndBack, DEFAULT_PACE, 0, "ski")!;
  it("donne 4 h 48 à 6 h 20 pour 1 200 m et 6 km aller, puis retour", () => {
    expect(computeStats(thereAndBack)).toMatchObject({ ascentM: 1200, descentM: 1200 });
    expect(plan.rule).toBe("ski");
    expect(plan.up.low).toBeCloseTo(h(3, 36), 0);
    expect(plan.up.high).toBeCloseTo(h(4, 45), 0);
    expect(plan.down.low).toBeCloseTo(h(1, 12), 0);
    expect(plan.down.high).toBeCloseTo(h(1, 35), 0);
    expect(plan.lowWalkMinutes).toBeCloseTo(h(4, 48), 0);
    expect(plan.walkMinutes).toBeCloseTo(h(6, 20), 0);
  });
  it("compte la descente d'un départ du haut comme le tiers de la remontée, jamais zéro", () => {
    const down = buildSchedule([seg(p(45 + KM6, 2200), p(45, 1000))], DEFAULT_PACE, 0, "ski")!;
    expect(down.up).toEqual({ low: 0, high: 0 });
    expect(down.walkMinutes).toBeCloseTo(h(1, 35), 0);
  });
  it("ajoute les pauses saisies aux deux bornes et les répartit", () => {
    const paused = buildSchedule(thereAndBack, DEFAULT_PACE, 30, "ski")!;
    expect(paused.totalMinutes - paused.walkMinutes).toBeCloseTo(30, 6);
    expect(paused.lowTotalMinutes - paused.lowWalkMinutes).toBeCloseTo(30, 6);
    expect(paused.minutesAt(2)).toBeCloseTo(paused.totalMinutes, 6);
    expect(paused.lowMinutesAt(2)).toBeCloseTo(paused.lowTotalMinutes, 6);
  });
});

describe("randonnée : entre les deux règles publiées", () => {
  it("prend par tronçon la plus courte et la plus longue du Club alpin allemand et de swisstopo", () => {
    const plan = buildSchedule(thereAndBack, DEFAULT_PACE, 0, "randonnee")!;
    // Montée : DAV 4 h 45, swisstopo 4 h 30. Descente : DAV 2 h 24 + 45 = 3 h 09, swisstopo 1 h 30 + 1 h 30 = 3 h.
    expect([plan.up.low, plan.up.high].map(Math.round)).toEqual([h(4, 30), h(4, 45)]);
    expect([plan.down.low, plan.down.high].map(Math.round)).toEqual([h(3), h(3, 9)]);
  });
  it("swisstopo n'est pas une borne haute : sur du long et peu raide, c'est lui le plus long", () => {
    const flat = [seg(p(45, 1000), p(45 + (10_000 / 111_194.93), 1500))];
    const plan = buildSchedule(flat, DEFAULT_PACE, 0, "randonnee")!;
    expect([plan.up.low, plan.up.high].map(Math.round)).toEqual([h(3, 20), h(3, 45)]);
  });
});

describe("les autres activités et l'allure réglée", () => {
  it("alpinisme, escalade, via ferrata et activité non dite : la règle de marche, en une seule valeur", () => {
    for (const activity of ["alpinisme", "escalade", "via-ferrata", ""] as const) {
      const plan = buildSchedule(thereAndBack, DEFAULT_PACE, 0, activity)!;
      expect(plan.rule).toBe("marche");
      expect(plan.lowWalkMinutes).toBe(plan.walkMinutes);
      expect(plan.walkMinutes).toBeCloseTo(h(7, 54), 0);
    }
  });
  it("une vitesse changée par la personne passe avant la règle de l'activité, sans fourchette", () => {
    for (const activity of ["ski", "randonnee"] as const) {
      const plan = buildSchedule(thereAndBack, { ...DEFAULT_PACE, descentMH: 1500 }, 0, activity)!;
      expect(plan.rule).toBe("tes-vitesses");
      expect(plan.lowWalkMinutes).toBe(plan.walkMinutes);
    }
  });
  it("une sortie enregistrée avant se relit : mêmes réglages, la règle suit l'activité", () => {
    const result = estimate(thereAndBack, { ...DEFAULT_TIMING, start: "07:00" }, "ski");
    expect(result.status === "ok" && result.schedule.rule).toBe("ski");
  });
});

describe("écriture d'une fourchette", () => {
  it("dit « entre », « environ » quand l'arrondi les confond, et rien de plus pour une seule valeur", () => {
    expect(durationRange(h(4, 48), h(6, 20))).toBe(`entre ${formatDuration(h(4, 48))} et ${formatDuration(h(6, 20))}`);
    expect(durationRange(121, 119)).toBe("environ 2 h");
    expect(durationRange(120, 120)).toBe("2 h");
    expect(passageRange("07:00", h(4, 50), h(6, 20))).toEqual({ text: "entre 11 h 50 et 13 h 20", nextDays: 0 });
    expect(passageRange("07:00", 120, 120)).toEqual({ text: "vers 9 h 00", nextDays: 0 });
    expect(passageRange("", 1, 2)).toBeNull();
  });
  it("nomme la règle dans les mots de l'avis montagne", () => {
    expect(ruleLines("ski", "ski", DEFAULT_TIMING.pace)[0]).toBe("Règle : Club alpin allemand, hiver (300 à 400 m de montée et 4 à 5 km par heure ; descente au tiers de la montée).");
    expect(ruleLines("ski", "ski", DEFAULT_TIMING.pace)).toContain("Descente comptée au tiers du temps qu’il faudrait pour la remonter. Pour une traversée, c’est une adaptation d’AlpiSafe, pas la règle publiée.");
    expect(ruleLines("marche", "alpinisme", DEFAULT_TIMING.pace)).toEqual(["Règle de marche seule (Club alpin allemand). Elle ne compte ni l’assurage, ni l’encordement, ni les rappels, ni l’attente."]);
  });
});
