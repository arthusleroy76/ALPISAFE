import { describe, expect, it } from "vitest";
import { TRAIL_PATH } from "@/features/preparation-sorties/composants/parcours/Trail";
import { dropFrames, measure, pointAt, samplePath } from "@/features/preparation-sorties/logique/parcours/trail-curve";

const STATIONS = [[50, 22], [150, 14], [250, 24], [350, 17], [450, 26], [550, 18]] as const;

describe("la courbe des pointillés", () => {
  it("part du premier point, finit au dernier et passe par les six", () => {
    const points = samplePath(TRAIL_PATH);
    expect(points[0]).toEqual([50, 22]);
    expect(points.at(-1)).toEqual([550, 18]);
    for (const [x, y] of STATIONS) expect(points.some((p) => p[0] === x && p[1] === y), `${x} ${y}`).toBe(true);
  });

  it("suit les Bézier : le milieu d'un arc n'est pas sur la corde", () => {
    const points = samplePath("M0 0C0 40 40 40 40 0", 4);
    expect(points).toHaveLength(5);
    expect(points[2]).toEqual([20, 30]);
  });

  it("donne la position et le cap à une longueur donnée, en pixels étirés", () => {
    const line = measure(samplePath("M0 0L10 0L10 10"), 2, 1);
    expect(line.length).toBe(30);
    expect(pointAt(line, 10)).toEqual({ x: 10, y: 0, angle: 0 });
    expect(pointAt(line, 25)).toEqual({ x: 20, y: 5, angle: 90 });
    expect(pointAt(line, -5)).toMatchObject({ x: 0, y: 0 });
    expect(pointAt(line, 99)).toMatchObject({ x: 20, y: 10 });
  });

  it("étire la goutte en route, la rend ronde au départ et à l'arrivée", () => {
    const line = measure(samplePath("M0 0L100 0"), 1, 1);
    const frames = dropFrames(line, 0, 100, 10);
    expect(frames).toHaveLength(11);
    expect(frames[0]).toMatchObject({ x: 0, sx: 1, sy: 1 });
    expect(frames[10]).toMatchObject({ x: 100, sx: 1, sy: 1 });
    expect(frames[5].x).toBe(50);
    expect(frames[5].sx).toBeGreaterThan(1.2);
    expect(frames[5].sy).toBeLessThan(0.9);
    // Dans l'autre sens aussi.
    expect(dropFrames(line, 100, 0, 10)[5].sx).toBeGreaterThan(1.2);
  });
});
