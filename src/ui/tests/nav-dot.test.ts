import { describe, expect, it } from "vitest";
import { dotAt, HOP_MS, hopFrames } from "@/ui/layout/nav-dot";

const box = (left: number, top: number, width: number) => ({ left, top, width });

describe("dotAt : la place du point", () => {
  it("se pose au milieu de l'entrée, au-dessus de son libellé", () => {
    expect(dotAt(box(300, 11, 80), box(0, 0, 1280))).toEqual({ x: 340, y: 14 });
  });
  it("compte depuis le coin de l'en-tête", () => {
    expect(dotAt(box(110, 58, 40), box(10, 8, 400))).toEqual({ x: 120, y: 53 });
  });
});

describe("hopFrames : le saut d'une entrée à l'autre", () => {
  const frames = hopFrames({ x: 100, y: 14 }, { x: 400, y: 14 });
  const moves = frames.map((frame) => {
    const [, x, y, sx, sy] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+), ([\d.]+)\)/.exec(String(frame.transform))!.map(Number);
    return { x, y, sx, sy, offset: frame.offset! };
  });

  it("dure entre 450 et 600 ms et ne touche qu'à `transform`", () => {
    expect(HOP_MS).toBeGreaterThanOrEqual(450);
    expect(HOP_MS).toBeLessThanOrEqual(600);
    for (const frame of frames) expect(Object.keys(frame).sort()).toEqual(["offset", "transform"]);
  });
  it("part de l'ancienne entrée et finit, au repos, sur la nouvelle", () => {
    expect(moves[0]).toMatchObject({ x: 100, y: 14, sx: 1, sy: 1, offset: 0 });
    expect(moves.at(-1)).toMatchObject({ x: 400, y: 14, sx: 1, sy: 1, offset: 1 });
    for (let i = 1; i < moves.length; i += 1) expect(moves[i].offset).toBeGreaterThan(moves[i - 1].offset);
  });
  it("monte en cloche, puis s'écrase à l'atterrissage", () => {
    const top = Math.min(...moves.map((m) => m.y));
    expect(top).toBeLessThan(14 - 8);
    expect(top).toBeGreaterThanOrEqual(0);
    const landing = moves.find((m) => m.sy < .8)!;
    expect(landing).toMatchObject({ x: 400, y: 14 });
    expect(landing.sx).toBeGreaterThan(1.2);
  });
  it("monte au-dessus de la plus haute des deux entrées quand elles sont sur deux lignes", () => {
    const ys = hopFrames({ x: 50, y: 53 }, { x: 300, y: 14 }).map((frame) => Number(/, (-?[\d.]+)px\)/.exec(String(frame.transform))![1]));
    expect(Math.min(...ys)).toBeLessThan(14);
  });
});
