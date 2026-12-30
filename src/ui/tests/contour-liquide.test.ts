import { describe, expect, it } from "vitest";
import { chemin, contour, CREUX, ONDE, PORTEE, rentrer, type Goutte, type Point } from "@/ui/composants/contour-liquide";

const L = 160;
const H = 48;
/** Distance au bord de la pilule, négative dedans. */
const ecart = ([x, y]: Point, l = L, h = H) => Math.hypot(x - Math.min(Math.max(x, h / 2), l - h / 2), y - h / 2) - h / 2;
const forme = (x: number, etat: Partial<Goutte> = {}) => contour({ l: L, h: H, x, y: H / 2, ...etat });
const ys = (points: Point[]) => points.map((p) => p[1]);
/** Hauteur de la pilule à l'abscisse `x`. */
const hauteur = (points: Point[], x: number) => {
  const pres = points.filter((p) => Math.abs(p[0] - x) < 5).map((p) => p[1]);
  return Math.max(...pres) - Math.min(...pres);
};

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
  it("au repos, la pilule est intacte", () => {
    const points = forme(80);
    expect(points.length).toBeGreaterThanOrEqual(48);
    for (const p of points) expect(Math.abs(ecart(p))).toBeLessThan(.01);
  });

  it("au survol, se renfle du côté du pointeur, et de celui-là seulement", () => {
    const bas = forme(80, { y: H + 10, force: 1 });
    expect(Math.max(...ys(bas))).toBeGreaterThan(H + 6);
    expect(Math.min(...ys(bas))).toBeGreaterThan(-.01);
    expect(Math.min(...ys(forme(80, { y: -10, force: 1 })))).toBeLessThan(-6);
    expect(Math.max(...forme(L + 10, { force: 1 }).map((p) => p[0]))).toBeGreaterThan(L + 6);
    // Dedans, près du bord : un renflement plus large et plus bas.
    expect(Math.max(...ys(forme(80, { y: H - 4, force: 1 })))).toBeGreaterThan(H + 3);
  });

  it("la pointe suit le pointeur sans dépasser la portée, et s'affine en sortant", () => {
    for (let dehors = 0; dehors <= PORTEE; dehors += 2) {
      for (const p of forme(60, { y: H + dehors, force: 1 })) expect(ecart(p)).toBeLessThanOrEqual(PORTEE + .01);
    }
    // Largeur à mi-saillie : la pointe est plus fine que le renflement.
    const large = (points: Point[]) => points.filter((p) => p[1] > (H + Math.max(...ys(points))) / 2).length;
    expect(large(forme(80, { y: H + 22, force: 1 }))).toBeLessThan(large(forme(80, { y: H + 4, force: 1 })));
  });

  it("à l'appui, se resserre autour du pointeur par le haut et par le bas, et là seulement", () => {
    for (const x of [45, 80, 115]) {
      const points = forme(x, { serre: 1 });
      expect(hauteur(points, x)).toBeLessThan(H - 8);
      const pres = points.filter((p) => Math.abs(p[0] - x) < 5);
      expect(Math.min(...pres.map((p) => p[1])), "le haut descend").toBeGreaterThan(4);
      expect(Math.max(...pres.map((p) => p[1])), "le bas monte").toBeLessThan(H - 4);
      expect(hauteur(points, x < 80 ? 120 : 40), "le reste ne se resserre pas").toBeGreaterThanOrEqual(H - .5);
    }
  });

  it("le pincement ne touche jamais le texte, même sur un grand bouton ou pendant le rebond", () => {
    for (const [l, h] of [[160, 48], [44, 44], [320, 56], [200, 96]]) {
      for (const p of contour({ l, h, x: l / 2, y: h / 2, serre: 2 })) expect(ecart(p, l, h)).toBeGreaterThan(-CREUX * 1.15 - .01);
    }
  });

  it("au relâchement, une onde part du pointeur vers les bouts puis s'éteint", () => {
    // L'endroit le plus déformé s'éloigne du pointeur.
    const loin = (onde: number) => {
      const points = contour({ l: 320, h: H, x: 160, y: H / 2, onde }).filter((p) => p[0] > 160 && p[0] < 290);
      return points.reduce((max, p) => (Math.abs(ecart(p, 320)) > Math.abs(ecart(max, 320)) ? p : max))[0];
    };
    expect(loin(.1)).toBeGreaterThan(loin(.01) + 10);
    expect(loin(.2)).toBeGreaterThan(loin(.1) + 10);
    for (const p of forme(80, { onde: ONDE })) expect(Math.abs(ecart(p))).toBeLessThan(.01);
  });

  it("l'onde laisse les bouts ronds", () => {
    for (let onde = 0; onde < ONDE; onde += .02) {
      const bouts = forme(110, { onde }).filter((p) => p[0] > L - 1.5 || p[0] < 1.5);
      for (const p of bouts) expect(Math.abs(ecart(p))).toBeLessThan(.4);
    }
  });

  it("ne se croise jamais et reste finie, quel que soit le pointeur, rebond compris", () => {
    for (const [l, h] of [[160, 48], [44, 44], [320, 56], [40, 44], [200, 96]]) {
      for (const x of [-26, 0, l / 5, l / 2, l - 8, l + 26]) {
        for (const y of [-26, 0, h / 4, h / 2, h + 8, h + 26]) for (const etat of [{ force: 1 }, { force: 1.3 }, { force: -.3 }, { serre: 1 }, { serre: 1.3 }, { serre: -.3, onde: .05 }, { force: .5, serre: .5, onde: 0 }, { force: 1, onde: .15 }]) {
          const points = contour({ l, h, x, y, vague: 1.2, phase: 2, ...etat });
          const cas = `${l}x${h} ${x} ${y} ${JSON.stringify(etat)}`;
          expect(points.flat().every(Number.isFinite), cas).toBe(true);
          expect(seCroise(points), cas).toBe(false);
          expect(seCroise(rentrer(points, 1.3)), `dedans ${cas}`).toBe(false);
        }
      }
    }
  });

  it("rentre le contour de 1 px et écrit une courbe fermée", () => {
    for (const p of rentrer(forme(80), 1)) expect(ecart(p)).toBeCloseTo(-1, 1);
    const d = chemin(forme(80, { serre: 1 }));
    expect(d).toMatch(/^M[-\d. ]+(C[-\d. ]+)+Z$/);
  });
});
