import { describe, expect, it } from "vitest";
import type { TrackPoint, TrackSegment } from "@/shared/gpx/types";
import { buildSchedule, DEFAULT_PACE, DEFAULT_TIMING, estimate, formatDuration, parseAmount, passageTime, walkingMinutes } from "@/features/preparation-sorties/logique/sortie/schedule";
import { climbAlong, computeStats } from "@/shared/trace/stats";

const p = (lat: number, ele: number | null): TrackPoint => ({ lat, lon: 6, ele, time: null });
const seg = (...points: TrackPoint[]): TrackSegment => ({ source: "track", name: null, points });
// Environ 111 m par millième de degré.
const hill = seg(p(45, 1000), p(45.009, 1300), p(45.018, 1600), p(45.027, 1350));

describe("climbAlong", () => {
  it("donne le dénivelé cumulé à chaque point, égal aux totaux à la fin", () => {
    const along = climbAlong([hill]);
    expect(along.map((c) => c.ascentM)).toEqual([0, 300, 600, 600]);
    expect(along.map((c) => c.descentM)).toEqual([0, 0, 0, 250]);
    const stats = computeStats([hill]);
    expect(along.at(-1)).toEqual({ ascentM: stats.ascentM, descentM: stats.descentM });
  });

  it("ne compte rien entre deux segments", () => {
    const along = climbAlong([seg(p(45, 1000), p(45.001, 1100)), seg(p(45.01, 2000), p(45.011, 2100))]);
    expect(along.at(-1)!.ascentM).toBe(200);
  });
});

describe("temps de marche (DIN 33466)", () => {
  it("retient le plus long des deux temps et la moitié de l'autre", () => {
    // 8 km à plat : 2 h ; 900 m de montée : 3 h → 3 h + 1 h.
    expect(walkingMinutes(8000, 900, 0, DEFAULT_PACE)).toBeCloseTo(240, 6);
    // Montée et descente additionnées : 2 h + 1 h = 3 h de vertical, contre 1 h à plat.
    expect(walkingMinutes(4000, 600, 500, DEFAULT_PACE)).toBeCloseTo(210, 6);
  });

  it("suit les vitesses choisies", () => {
    expect(walkingMinutes(8000, 0, 0, { ...DEFAULT_PACE, flatKmH: 2 })).toBeCloseTo(240, 6);
  });
});

describe("horaire le long de la trace", () => {
  it("répartit les pauses au prorata de la marche et finit sur le total", () => {
    const plan = buildSchedule([hill], DEFAULT_PACE, 60)!;
    expect(plan.totalMinutes).toBeCloseTo(plan.walkMinutes + 60, 6);
    expect(plan.minutesAt(0)).toBe(0);
    expect(plan.minutesAt(3)).toBeCloseTo(plan.totalMinutes, 6);
    expect(plan.minutesAt(1)).toBeGreaterThan(0);
    expect(plan.minutesAt(2)).toBeGreaterThan(plan.minutesAt(1));
  });

  it("n'estime rien sans altitude", () => {
    expect(buildSchedule([seg(p(45, null), p(45.01, null))], DEFAULT_PACE, 0)).toBeNull();
  });
});

const M_PER_DEGREE = 111_195;
/** Trace vers le nord, un point tous les 100 m, qui passe par les altitudes données au bout de chaque tronçon. */
const route = (startEle: number, ...legs: Array<{ km: number; to: number }>): TrackSegment => {
  const points = [p(45, startEle)];
  for (const { km, to } of legs) {
    const from = points.at(-1)!;
    const steps = km * 10;
    for (let i = 1; i <= steps; i += 1) {
      points.push(p(from.lat + (i * 100) / M_PER_DEGREE, from.ele! + ((to - from.ele!) * i) / steps));
    }
  }
  return seg(...points);
};
const walk = (segment: TrackSegment) => buildSchedule([segment], DEFAULT_PACE, 0)!;

describe("montée et descente calculées séparément", () => {
  it("n'efface pas une longue descente derrière une montée raide", () => {
    // Montée : 4 h + 30 min. Descente : 4 h + 1 h 12. Sur les totaux, la règle donnerait 8 h 54.
    expect(walk(route(1000, { km: 4, to: 2200 }, { km: 16, to: 1000 })).walkMinutes).toBeCloseTo(582, 0);
  });

  it("garde la durée d'un aller-retour raide, où le dénivelé domine dans les deux sens", () => {
    expect(walk(route(1000, { km: 6, to: 2000 }, { km: 6, to: 1000 })).walkMinutes).toBeCloseTo(410, 0);
  });

  it("additionne les montées entre elles, sans allonger un parcours en vagues", () => {
    const waves = route(1000, { km: 2, to: 1600 }, { km: 8, to: 1000 }, { km: 2, to: 1600 }, { km: 8, to: 1000 });
    expect(walk(waves).walkMinutes).toBeCloseTo(582, 0);
  });

  it("compte un replat avec la pente qui suit, ou avec la dernière en fin de trace", () => {
    const before = walk(route(1000, { km: 4, to: 1000 }, { km: 4, to: 2200 }));
    expect(before.minutesAt(40)).toBeCloseTo(60, 0);
    expect(before.walkMinutes).toBeCloseTo(300, 0);
    // Descente : 8 km à plat, 2 h ; 1 200 m, 2 h 24.
    expect(walk(route(2200, { km: 4, to: 1000 }, { km: 4, to: 1000 })).walkMinutes).toBeCloseTo(204, 0);
  });

  it("compte un plateau entre deux pentes avec la descente, pas avec la montée", () => {
    // Plateau avec la descente : 4 h 30 + 5 h 12. Avec la montée, ce serait 6 h + 2 h 54.
    const plateau = route(1000, { km: 4, to: 2200 }, { km: 12, to: 2200 }, { km: 4, to: 1000 });
    expect(walk(plateau).walkMinutes).toBeCloseTo(582, 0);
  });

  it("n'avance jamais à reculons d'un point au suivant", () => {
    const track = route(1000, { km: 3, to: 1000 }, { km: 4, to: 2200 }, { km: 2, to: 2200 }, { km: 9, to: 1100 });
    const plan = walk(track);
    const minutes = track.points.map((_, i) => plan.minutesAt(i));
    expect(minutes.every((value, i) => i === 0 || value >= minutes[i - 1])).toBe(true);
    expect(minutes.at(-1)).toBeCloseTo(plan.totalMinutes, 6);
  });
});

describe("affichage", () => {
  it("arrondit les durées à 5 minutes", () => {
    expect(formatDuration(37)).toBe("35 min");
    expect(formatDuration(240)).toBe("4 h");
    expect(formatDuration(273.4)).toBe("4 h 35");
    expect(formatDuration(242)).toBe("4 h");
    expect(formatDuration(1)).toBe("moins de 5 min");
  });

  it("donne l'heure de passage arrondie, et le jour suivant au besoin", () => {
    expect(passageTime("07:00", 273.4)).toEqual({ clock: "11 h 35", nextDays: 0 });
    expect(passageTime("23:00", 125)).toEqual({ clock: "1 h 05", nextDays: 1 });
    expect(passageTime("", 60)).toBeNull();
    expect(passageTime("25:00", 60)).toBeNull();
  });

  it("lit une saisie dans ses bornes, virgule comprise", () => {
    expect(parseAmount("3,5", [1, 8])).toBe(3.5);
    expect(parseAmount("", [1, 8])).toBeNull();
    expect(parseAmount("12", [1, 8])).toBeNull();
    expect(parseAmount("abc", [1, 8])).toBeNull();
  });
});

describe("réglages saisis", () => {
  it("part des vitesses de la norme, sans pause ni heure de départ", () => {
    const result = estimate([hill], DEFAULT_TIMING);
    expect(result.status).toBe("ok");
  });

  it("ne calcule rien tant qu'une saisie est hors bornes", () => {
    expect(estimate([hill], { ...DEFAULT_TIMING, pace: { ...DEFAULT_TIMING.pace, ascentMH: "5" } }).status).toBe("invalid");
    expect(estimate([hill], { ...DEFAULT_TIMING, pause: "-3" }).status).toBe("invalid");
  });

  it("accepte un champ de pauses vide comme zéro", () => {
    const result = estimate([hill], { ...DEFAULT_TIMING, pause: "" });
    expect(result.status === "ok" && result.schedule.pauseMinutes).toBe(0);
  });

  it("dit quand l'altitude manque", () => {
    expect(estimate([seg(p(45, null), p(45.01, null))], DEFAULT_TIMING).status).toBe("no-elevation");
  });
});
