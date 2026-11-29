import { describe, expect, it } from "vitest";
import { buildThreadPath, flightProgress, lengthAtY, pageThreadLength, pointAtLength, readingLine, sceneThread, THREAD_START } from "@/domain/home/thread";

describe("flightProgress : position de défilement du héros", () => {
  // En-tête de 56 px, héros de 1 600 px, scène de 800 px : le vol dure 856 px.
  const geometry = { heroTop: 56, heroHeight: 1600, stageHeight: 800 };
  it("va de 0 en haut de page à 1 quand la scène se libère", () => {
    expect(flightProgress({ ...geometry, scrollY: 0 })).toBe(0);
    expect(flightProgress({ ...geometry, scrollY: 428 })).toBe(0.5);
    expect(flightProgress({ ...geometry, scrollY: 856 })).toBe(1);
    expect(flightProgress({ ...geometry, scrollY: 5000 })).toBe(1);
    expect(flightProgress({ ...geometry, scrollY: -50 })).toBe(0);
  });
  it("reste défini quand le héros n'est pas plus haut que la scène", () => {
    expect(flightProgress({ heroTop: 0, heroHeight: 800, stageHeight: 800, scrollY: 0 })).toBe(0);
    expect(flightProgress({ heroTop: 0, heroHeight: 800, stageHeight: 800, scrollY: 1 })).toBe(1);
  });
});

describe("sceneThread : part du fil dessinée sur le relief", () => {
  it("montre un début dès l'arrivée, puis tout le tracé en fin de vol", () => {
    expect(sceneThread(0)).toBe(THREAD_START);
    expect(THREAD_START).toBeGreaterThan(0.05);
    expect(THREAD_START).toBeLessThan(0.4);
    expect(sceneThread(1)).toBe(1);
  });
  it("ne recule jamais", () => {
    let previous = 0;
    for (let p = 0; p <= 1; p += 0.02) {
      expect(sceneThread(p)).toBeGreaterThanOrEqual(previous);
      previous = sceneThread(p);
    }
  });
});

const nodes = [{ x: 600, y: 100 }, { x: 200, y: 500 }, { x: 700, y: 900 }];

describe("buildThreadPath : tracé le long de la page", () => {
  const path = buildThreadPath(nodes);
  it("passe par chaque étape et descend toujours", () => {
    expect(path.d.startsWith("M600 100")).toBe(true);
    expect(path.d.endsWith("700 900")).toBe(true);
    expect(path.points.some((p) => Math.abs(p.x - 200) < 0.5 && Math.abs(p.y - 500) < 0.5)).toBe(true);
    for (let i = 1; i < path.points.length; i += 1) expect(path.points[i].y).toBeGreaterThanOrEqual(path.points[i - 1].y);
  });
  it("ondule entre les étapes en partant à la verticale", () => {
    const near = path.points.find((p) => p.y > 120)!;
    expect(Math.abs(near.x - 600)).toBeLessThan(20);
    const middle = pointAtLength(path, lengthAtY(path, 300));
    expect(middle.x).toBeCloseTo(400, 0);
  });
  it("mesure sa longueur", () => {
    expect(path.length).toBeGreaterThan(Math.hypot(400, 400) + Math.hypot(500, 400) - 1);
    expect(path.points.at(-1)!.s).toBeCloseTo(path.length, 5);
  });
  it("ignore une étape qui remonterait", () => {
    const sorted = buildThreadPath([{ x: 0, y: 0 }, { x: 10, y: 300 }, { x: 50, y: 200 }, { x: 0, y: 400 }]);
    for (let i = 1; i < sorted.points.length; i += 1) expect(sorted.points[i].y).toBeGreaterThanOrEqual(sorted.points[i - 1].y);
    expect(sorted.points.some((p) => Math.abs(p.x - 50) < 0.5)).toBe(false);
  });
  it("reste vide avec moins de deux étapes", () => {
    expect(buildThreadPath([{ x: 1, y: 1 }])).toEqual({ d: "", length: 0, points: [] });
  });
});

describe("lengthAtY et pointAtLength", () => {
  const path = buildThreadPath(nodes);
  it("avance avec la hauteur lue et reste borné", () => {
    expect(lengthAtY(path, 0)).toBe(0);
    expect(lengthAtY(path, 2000)).toBe(path.length);
    expect(lengthAtY(path, 600)).toBeGreaterThan(lengthAtY(path, 400));
  });
  it("retrouve le point à la longueur demandée", () => {
    for (const y of [150, 420, 760]) expect(pointAtLength(path, lengthAtY(path, y)).y).toBeCloseTo(y, 0);
    expect(pointAtLength(path, -5)).toMatchObject({ x: 600, y: 100 });
    expect(pointAtLength(path, 1e9)).toMatchObject({ x: 700, y: 900 });
  });
});

describe("pageThreadLength : relais entre le relief et la page", () => {
  const path = buildThreadPath(nodes);
  it("attend la fin du vol avant de tracer sur la page", () => {
    expect(pageThreadLength(path, 0.99, 600)).toBe(0);
    expect(pageThreadLength(path, 1, 600)).toBe(lengthAtY(path, 600));
    expect(pageThreadLength(path, 1, 50)).toBe(0);
  });
});

describe("readingLine : hauteur de la tête du fil", () => {
  const screen = { viewport: 800, documentHeight: 3000 };
  it("suit la lecture à 62 % de l'écran", () => {
    expect(readingLine({ ...screen, scrollY: 0 })).toBe(496);
    expect(readingLine({ ...screen, scrollY: 1000 })).toBe(1496);
  });
  it("atteint le bas de la page quand on ne peut plus défiler", () => {
    expect(readingLine({ ...screen, scrollY: 2200 })).toBe(3000);
  });
  it("avance sans à-coup à l'approche du bas", () => {
    let previous = 0;
    for (let scrollY = 0; scrollY <= 2200; scrollY += 20) {
      const line = readingLine({ ...screen, scrollY });
      expect(line).toBeGreaterThanOrEqual(previous);
      expect(line - previous).toBeLessThan(scrollY === 0 ? 500 : 41);
      previous = line;
    }
  });
});
