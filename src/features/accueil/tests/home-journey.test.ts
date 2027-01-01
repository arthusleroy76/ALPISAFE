import { describe, expect, it } from "vitest";
import { homeJourney, journeyAt, stopAnchors, stopAt, type Stop, glide } from "@/features/accueil/logique/journey";

const sections = [{ top: 56, height: 800 }, { top: 856, height: 900 }, { top: 1756, height: 900 }, { top: 2656, height: 500 }];

describe("stopAnchors : position de défilement de chaque étape", () => {
  it("part de 0, centre chaque section et finit dès que la dernière est entière", () => {
    expect(stopAnchors(sections, 800, 3400)).toEqual([0, 906, 1806, 2356]);
  });
  it("reste croissant sur une page courte", () => {
    expect(stopAnchors(sections, 800, 1000)).toEqual([0, 200, 200, 200]);
  });
});

describe("journeyAt", () => {
  it("situe la lecture entre deux étapes", () => {
    const anchors = [0, 100, 300];
    expect(journeyAt(-10, anchors)).toEqual({ index: 0, t: 0 });
    expect(journeyAt(50, anchors)).toEqual({ index: 0, t: 0.5 });
    expect(journeyAt(100, anchors)).toEqual({ index: 1, t: 0 });
    expect(journeyAt(200, anchors)).toEqual({ index: 1, t: 0.5 });
    expect(journeyAt(900, anchors)).toEqual({ index: 1, t: 1 });
    expect(journeyAt(200, [0, 200, 200, 200])).toEqual({ index: 2, t: 1 });
  });
});

describe("stopAt", () => {
  const a: Stop = { along: 0, follow: 0, azimuth: 0, elevation: 20, distance: 20, shift: 0.2 };
  const b: Stop = { along: 1, follow: 1, azimuth: 100, elevation: 40, distance: 10, shift: -0.2 };
  it("avance le point au rythme de la molette, et la caméra en douceur", () => {
    expect(stopAt([a, b], 0, 0)).toEqual(a);
    expect(stopAt([a, b], 0, 1)).toEqual(b);
    const quarter = stopAt([a, b], 0, 0.25);
    expect(quarter.along).toBe(0.25);
    expect(quarter.azimuth).toBeGreaterThan(0);
    expect(quarter.azimuth).toBeLessThan(25);
    expect(stopAt([a, b], 0, 0.5)).toMatchObject({ along: 0.5, azimuth: 50, distance: 15 });
  });
  it("ralentit la caméra aux étapes, sans jamais dépasser 1,3 fois sa vitesse moyenne entre deux", () => {
    const azimuth = (t: number) => stopAt([a, b], 0, t).azimuth;
    const speeds = Array.from({ length: 100 }, (_, i) => azimuth((i + 1) / 100) - azimuth(i / 100)); // moyenne : 1
    expect(Math.max(...speeds)).toBeLessThanOrEqual(1.3);
    expect(speeds[0]).toBeLessThan(0.8);
    expect(speeds.at(-1)!).toBeLessThan(0.8);
  });
});

/** Accroche, catégories et limite : cinq vues sans météo ni catalogue, huit quand tout est branché. */
const COUNTS = [5, 6, 7, 8];

describe.each(COUNTS)("parcours de l'accueil en %i vues", (count) => {
  const journey = homeJourney(count);
  it("a une vue par section et un point qui ne recule jamais, du sommet à la fin du fil", () => {
    expect(journey).toHaveLength(count);
    expect(journey[0].along).toBeLessThanOrEqual(0.05);
    expect(journey.at(-1)!.along).toBe(1);
    for (let i = 1; i < count; i += 1) expect(journey[i].along).toBeGreaterThan(journey[i - 1].along);
  });
  it("laisse la place au texte : la scène alterne de côté, centrée à la deuxième catégorie où le titre se couche", () => {
    journey.slice(1, -1).forEach(({ shift }, i) => expect(shift).toBe([-0.11, 0, -0.11, 0.11, -0.11, 0.11][i]));
  });
  it("change peu de hauteur et d'angle d'une vue à la suivante", () => {
    for (let i = 1; i < count - 1; i += 1) {
      const [a, b] = [journey[i - 1], journey[i]];
      expect(Math.abs(b.elevation - a.elevation), `hauteur, vue ${i + 1}`).toBeLessThanOrEqual(count === 8 ? 16 : 28); // moins de vues, donc de plus grands pas
      expect(Math.abs(b.azimuth - a.azimuth), `angle, vue ${i + 1}`).toBeLessThanOrEqual(20);
      // Assez loin pour que le relief défile lentement à l'écran.
      expect(b.distance).toBeGreaterThanOrEqual(13);
    }
  });
});

describe("glide : un mouvement amorti, sans à-coup", () => {
  const run = (frame: number, seconds: number) => {
    const path = [0];
    let [value, speed] = [0, 0];
    for (let i = 0; i < Math.round(seconds / frame); i += 1) {
      [value, speed] = glide(value, speed, 1, frame);
      path.push(value);
    }
    return path;
  };
  it("démarre en douceur, prend son temps, puis arrive sans dépasser", () => {
    const path = run(1 / 60, 1.8);
    expect(path[1]).toBeLessThan(0.02);
    expect(path[30]).toBeLessThan(0.65); // une demi-seconde après un cran, le mouvement est encore ample et lent
    expect(Math.max(...path)).toBeLessThanOrEqual(1);
    expect(path.at(-1)!).toBeGreaterThan(0.98);
  });
  it("donne le même mouvement à 10 comme à 60 images par seconde", () => {
    expect(run(1 / 10, 0.5).at(-1)!).toBeCloseTo(run(1 / 60, 0.5).at(-1)!, 6);
  });
});
