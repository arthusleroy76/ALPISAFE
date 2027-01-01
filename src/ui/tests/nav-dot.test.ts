import { describe, expect, it } from "vitest";
import { dotAt, HOP_MS, hopFrames } from "@/ui/layout/nav-dot";

const box = (left: number, top: number, height = 20) => ({ left, top, height });

describe("dotAt : la place du point", () => {
  it("se pose à gauche du libellé, à mi-hauteur", () => {
    expect(dotAt(box(300, 23), box(0, 0))).toEqual({ x: 291, y: 33 });
  });
  it("compte depuis le coin de l'en-tête", () => {
    expect(dotAt(box(110, 58), box(10, 8))).toEqual({ x: 91, y: 60 });
  });
});

describe("hopFrames : le saut d'une entrée à l'autre", () => {
  const read = (from: { x: number; y: number }, to: { x: number; y: number }) => hopFrames(from, to).map((frame) => {
    const [, x, y, sx, sy] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+), ([\d.]+)\)/.exec(String(frame.transform))!.map(Number);
    return { x, y, sx, sy, offset: frame.offset!, ms: frame.offset! * HOP_MS };
  });
  const moves = read({ x: 100, y: 33 }, { x: 400, y: 33 });
  const landing = moves.find((m) => m.x === 400)!;

  it("dure entre 650 et 800 ms et ne touche qu'à `transform`", () => {
    expect(HOP_MS).toBeGreaterThanOrEqual(650);
    expect(HOP_MS).toBeLessThanOrEqual(800);
    for (const frame of hopFrames({ x: 0, y: 33 }, { x: 90, y: 33 })) expect(Object.keys(frame).sort()).toEqual(["offset", "transform"]);
  });
  it("part de l'ancienne place et finit, au repos, sur la nouvelle", () => {
    expect(moves[0]).toMatchObject({ x: 100, y: 33, sx: 1, sy: 1, offset: 0 });
    expect(moves.at(-1)).toMatchObject({ x: 400, y: 33, sx: 1, sy: 1, offset: 1 });
    for (let i = 1; i < moves.length; i += 1) expect(moves[i].offset).toBeGreaterThan(moves[i - 1].offset);
  });
  it("touche la nouvelle place après 450 ms, que le saut soit court ou long", () => {
    expect(landing.ms).toBeCloseTo(450);
    expect(read({ x: 100, y: 33 }, { x: 160, y: 33 }).find((m) => m.x === 160)!.ms).toBeCloseTo(450);
  });
  it("s'étire en vol, le plus au sommet", () => {
    const top = moves.reduce((a, b) => (b.y < a.y ? b : a));
    expect(top.sy).toBeGreaterThan(1.2);
    expect(top.sx).toBeLessThan(.9);
  });
  it("s'écrase à l'arrivée, puis rebondit une fois", () => {
    const after = moves.slice(moves.indexOf(landing) + 1);
    expect(after[0].sx).toBeGreaterThan(1.15);
    expect(after[0].sy).toBeLessThan(.85);
    expect(Math.min(...after.map((m) => m.y))).toBeCloseTo(33 - 3.5, 0);
    expect(after.every((m) => m.x === 400)).toBe(true);
  });
  it("monte plus haut pour aller plus loin, sans sortir de l'en-tête", () => {
    const peak = (distance: number, y: number) => Math.min(...read({ x: 0, y }, { x: distance, y }).map((m) => m.y));
    expect(peak(60, 300)).toBeCloseTo(300 - 31, 0);
    expect(peak(300, 300)).toBeCloseTo(300 - 120, 0);
    expect(peak(300, 33)).toBeCloseTo(5, 0);
    expect(peak(300, 33)).toBeGreaterThanOrEqual(4);
  });
  it("monte au-dessus de la plus haute des deux entrées quand elles sont sur deux lignes", () => {
    expect(Math.min(...read({ x: 50, y: 68 }, { x: 300, y: 24 }).map((m) => m.y))).toBeLessThan(14);
  });
});
