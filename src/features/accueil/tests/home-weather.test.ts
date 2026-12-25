import { describe, expect, it } from "vitest";
import { boltPath, CYCLE_S, flashAt, MIN_STRIKE_GAP_S, strikeAt, strikeTimes, weatherAt } from "@/features/accueil/logique/weather";

const KEYS = ["clouds", "storm", "rain", "snow", "stars", "sun", "sea", "sunHeight", "sunAlong"] as const;
const samples = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

describe("météo de l'accueil, au fil du temps", () => {
  it("change sans à-coup : aucune valeur ne saute d'une demi-seconde à l'autre", () => {
    let previous = weatherAt(0);
    for (const t of samples(0.5, CYCLE_S * 2, 0.5)) {
      const now = weatherAt(t);
      for (const key of KEYS) expect(Math.abs(now[key] - previous[key]), `${key} à ${t} s`).toBeLessThan(0.05);
      previous = now;
    }
  });

  it("passe par le soleil, l'orage, la mer de nuages et la neige, puis recommence", () => {
    const cycle = samples(0, CYCLE_S, 0.5).map(weatherAt);
    expect(cycle.some((w) => w.sun > 0.98 && w.clouds < 0.02 && w.sea < 0.02)).toBe(true);
    expect(cycle.some((w) => w.storm > 0.98 && w.rain > 0.98)).toBe(true);
    // À cette latitude le soleil n'est déjà plus au zénith quand la mer de nuages s'installe : encore bien visible, pas éblouissant.
    expect(cycle.some((w) => w.sea > 0.98 && w.sun > 0.5 && w.rain < 0.02)).toBe(true);
    expect(cycle.some((w) => w.snow > 0.98 && w.rain < 0.02)).toBe(true);
    for (const w of cycle) {
      expect(Math.min(w.storm, w.snow)).toBeLessThan(0.5);
      expect(Math.min(w.storm, w.sun)).toBeLessThan(0.5);
    }
    for (const key of KEYS) expect(weatherAt(37 + CYCLE_S)[key]).toBeCloseTo(weatherAt(37)[key], 6);
  });

  it("dure 4 min : lever de soleil à l'arrivée, orage dans la première minute, puis la mer de nuages", () => {
    expect(CYCLE_S).toBe(240);
    expect(weatherAt(0).sun).toBeGreaterThan(0.85);
    expect(weatherAt(0).sunHeight).toBeGreaterThan(0);
    expect(weatherAt(0).sunHeight).toBeLessThan(0.5);
    const first = (test: (w: ReturnType<typeof weatherAt>) => boolean) => samples(0, CYCLE_S, 0.5).find((t) => test(weatherAt(t))) ?? Infinity;
    expect(first((w) => w.storm > 0.9)).toBeLessThan(60);
    expect(first((w) => w.sea > 0.9)).toBeGreaterThan(first((w) => w.storm > 0.9));
    expect(first((w) => w.sea > 0.9) - first((w) => w.sea > 0.1)).toBeGreaterThan(20);
  });

  it("fait suivre au soleil un arc : il monte, culmine, descend toujours dans le même sens, puis c'est la nuit", () => {
    // Fenêtre tenue dans le jour réel (le soleil se couche avant la fin de la visite affichée ici).
    const day = samples(0, 120, 1).map(weatherAt);
    const top = day.reduce((best, w, i) => (w.sunHeight > day[best].sunHeight ? i : best), 0);
    expect(top).toBeGreaterThan(40);
    expect(top).toBeLessThan(90);
    for (let i = 1; i < day.length; i += 1) {
      expect(day[i].sunAlong).toBeGreaterThan(day[i - 1].sunAlong);
      expect(Math.sign(day[i].sunHeight - day[i - 1].sunHeight)).toBe(i <= top ? 1 : -1);
    }
    const night = samples(165, 200, 1).map(weatherAt);
    for (const w of night) {
      expect(w.sunHeight).toBeLessThan(0);
      expect(w.sun).toBeLessThan(0.05);
    }
  });

  it("lève le soleil de biais, pas droit vers le zénith : il avance autant à l'horizontale qu'il ne monte", () => {
    const start = weatherAt(0);
    const later = weatherAt(10);
    // Dix secondes après le début de la visite, encore loin de la culmination (vers 0,92) : la montée reste lente.
    expect(later.sunHeight).toBeLessThan(0.6);
    // L'azimut, lui, a déjà nettement avancé : la trajectoire est oblique, pas verticale.
    expect(later.sunAlong - start.sunAlong).toBeGreaterThan(0.03);
  });

  it("culmine à une hauteur plausible pour une latitude alpine, jamais au zénith", () => {
    const top = Math.max(...samples(0, CYCLE_S, 0.5).map((t) => weatherAt(t).sunHeight));
    expect(top).toBeGreaterThan(0.85);
    expect(top).toBeLessThan(0.95);
  });

  it("passe lentement de la nuit au jour : plus de 25 s", () => {
    // Le lever suivant, juste avant la fin du tour.
    const times = samples(190, CYCLE_S + 30, 0.5);
    const dawn = times.find((t) => weatherAt(t).sun > 0.05)!;
    const day = times.find((t) => weatherAt(t).sun > 0.9)!;
    expect(day - dawn).toBeGreaterThan(25);
  });

  it("des étoiles seulement sous un ciel sans nuages", () => {
    for (const t of samples(0, CYCLE_S, 1)) {
      const w = weatherAt(t);
      expect(w.stars).toBeLessThanOrEqual(1 - w.clouds * 0.9 + 1e-9);
    }
  });
});

describe("éclairs", () => {
  const strikes = strikeTimes(0, 2000);

  it("ne tombent que pendant l'orage", () => {
    expect(strikes.length).toBeGreaterThan(20);
    for (const t of strikes) expect(weatherAt(t).storm, `éclair à ${t} s`).toBeGreaterThan(0.6);
  });

  it("restent espacés : jamais deux en moins de 2,5 s", () => {
    expect(MIN_STRIKE_GAP_S).toBeGreaterThanOrEqual(2.5);
    for (let i = 1; i < strikes.length; i += 1) expect(strikes[i] - strikes[i - 1]).toBeGreaterThanOrEqual(MIN_STRIKE_GAP_S);
  });

  it("jamais plus de trois flashs par seconde (règle d'accessibilité), éclat plafonné", () => {
    const step = 0.005;
    const values = samples(0, 600, step).map(flashAt);
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
    // Un flash : la lueur dépasse la moitié de son plafond puis retombe.
    const rises = values.flatMap((value, i) => (i > 0 && value >= 0.5 && values[i - 1] < 0.5 ? [i * step] : []));
    expect(rises.length).toBeGreaterThan(5);
    for (const t of rises) expect(rises.filter((other) => other >= t && other < t + 1).length).toBeLessThanOrEqual(3);
  });

  it("le ciel reste noir hors des éclairs", () => {
    const quiet = samples(0, CYCLE_S, 0.25).filter((t) => strikeTimes(t - 1.5, t + 0.1).length === 0);
    expect(quiet.length).toBeGreaterThan(100);
    for (const t of quiet) expect(flashAt(t)).toBeLessThan(0.01);
  });

  it("donne l'éclair visible à un instant, avec son âge", () => {
    const first = strikes[0];
    expect(strikeAt(first + 0.1)).toMatchObject({ time: first });
    expect(strikeAt(first + 0.1)!.age).toBeCloseTo(0.1, 6);
    expect(strikeAt(first - 0.01)?.time ?? -1).not.toBe(first);
  });
});

describe("forme d'un éclair", () => {
  const from: [number, number, number] = [0, 8, 0];
  const to: [number, number, number] = [1.5, 0.5, -1];

  it("est la même pour la même graine, différente pour une autre", () => {
    expect(boltPath(7, from, to)).toEqual(boltPath(7, from, to));
    expect(boltPath(8, from, to)).not.toEqual(boltPath(7, from, to));
  });

  it("descend du ciel jusqu'au sol en un trait continu", () => {
    const segments = boltPath(3, from, to);
    const main = segments.filter((s) => s.width === 1);
    expect(main[0].a).toEqual(from);
    expect(main.at(-1)!.b).toEqual(to);
    for (let i = 1; i < main.length; i += 1) expect(main[i].a).toEqual(main[i - 1].b);
    const starts = new Set(segments.map((s) => s.b.join()).concat(from.join()));
    for (const s of segments) expect(starts.has(s.a.join())).toBe(true);
  });

  it("se ramifie, avec des branches plus fines qui ne remontent pas au-dessus du départ", () => {
    const branched = [1, 2, 3, 4, 5].map((seed) => boltPath(seed, from, to).filter((s) => s.width < 1));
    expect(branched.some((branches) => branches.length > 0)).toBe(true);
    for (const branches of branched) {
      for (const s of branches) {
        expect(s.width).toBeGreaterThan(0);
        expect(s.b[1]).toBeLessThanOrEqual(from[1]);
      }
    }
  });
});
