import { describe, expect, it } from "vitest";
import { chemin, contour, PORTEE, rentrer, type Point } from "@/ui/composants/contour-liquide";

const L = 160;
const H = 48;
/** Distance au bord de la pilule, négative dedans. */
const ecart = ([x, y]: Point, l = L, h = H) => Math.hypot(x - Math.min(Math.max(x, h / 2), l - h / 2), y - h / 2) - h / 2;
const forme = (x: number, y: number, force = 1, l = L, h = H) => contour({ l, h, x, y, force });
const ys = (points: Point[]) => points.map((p) => p[1]);

/** Deux côtés non voisins du polygone qui se coupent : la forme fait une boucle. */
function seCroise(p: Point[]) {
  const sens = (a: Point, b: Point, c: Point) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  return p.some((a, i) => p.some((c, j) => {
    const [b, d] = [p[(i + 1) % p.length], p[(j + 1) % p.length]];
    if (j <= i + 1 || (i === 0 && j === p.length - 1)) return false;
    return sens(a, b, c) * sens(a, b, d) < 0 && sens(c, d, a) * sens(c, d, b) < 0;
  }));
}

describe("contour liquide", () => {
  it("sans pointeur, la pilule est intacte", () => {
    const points = forme(80, 60, 0);
    expect(points.length).toBeGreaterThanOrEqual(48);
    for (const p of points) expect(Math.abs(ecart(p))).toBeLessThan(.01);
  });

  it("se renfle du côté du pointeur, et de celui-là seulement", () => {
    const bas = forme(80, H + 10);
    expect(Math.max(...ys(bas))).toBeGreaterThan(H + 6);
    expect(Math.min(...ys(bas))).toBeGreaterThan(-.01);
    expect(Math.min(...ys(forme(80, -10)))).toBeLessThan(-6);
    expect(Math.max(...forme(L + 10, H / 2).map((p) => p[0]))).toBeGreaterThan(L + 6);
    // Dedans, près du bord : un renflement plus large et plus bas.
    expect(Math.max(...ys(forme(80, H - 4)))).toBeGreaterThan(H + 3);
  });

  it("la pointe suit le pointeur sans dépasser la portée, et s'affine en sortant", () => {
    for (let dehors = 0; dehors <= PORTEE; dehors += 2) {
      for (const p of forme(60, H + dehors)) expect(ecart(p)).toBeLessThanOrEqual(PORTEE + .01);
    }
    // Largeur à mi-saillie : la pointe est plus fine que le renflement.
    const large = (points: Point[]) => points.filter((p) => p[1] > (H + Math.max(...ys(points))) / 2).length;
    expect(large(forme(80, H + 22))).toBeLessThan(large(forme(80, H + 4)));
  });

  it("ne se croise jamais et reste finie, quel que soit le pointeur, rebond compris", () => {
    for (const [l, h] of [[160, 48], [44, 44], [320, 56], [40, 44]]) {
      for (let x = -30; x <= l + 30; x += l / 8) {
        for (const y of [-26, -8, 0, h / 4, h / 2, h - 1, h + 8, h + 26]) {
          for (const force of [1, 1.3, -.3]) {
            const points = contour({ l, h, x, y, force, vague: 1.2, phase: 2 });
            expect(points.flat().every(Number.isFinite), `${l}x${h} ${x} ${y}`).toBe(true);
            expect(seCroise(points), `${l}x${h} ${x} ${y} ${force}`).toBe(false);
            expect(seCroise(rentrer(points, 1)), `dedans ${l}x${h} ${x} ${y} ${force}`).toBe(false);
          }
        }
      }
    }
    expect(forme(80, H / 2).flat().every(Number.isFinite)).toBe(true);
  });

  it("rentre le contour de 1 px et écrit une courbe fermée", () => {
    for (const p of rentrer(forme(80, 0, 0), 1)) expect(ecart(p)).toBeCloseTo(-1, 1);
    const d = chemin(forme(80, H + 10));
    expect(d).toMatch(/^M[-\d. ]+(C[-\d. ]+)+Z$/);
  });
});
