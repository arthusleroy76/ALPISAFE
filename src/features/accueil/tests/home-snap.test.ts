import { describe, expect, it } from "vitest";
import { restingPoint } from "@/features/accueil/logique/snap";

const points = [0, 800, 1600, 2400, 2700];

describe("restingPoint : où la page se pose après un geste de molette", () => {
  it("un cran suffit pour la catégorie suivante, dans les deux sens", () => {
    expect(restingPoint(points, 0, 100, 100)).toBe(800);
    expect(restingPoint(points, 1600, 1500, -100)).toBe(800);
  });
  it("un élan qui dépasse un peu revient sur la catégorie passée", () => {
    expect(restingPoint(points, 0, 1100, 1100)).toBe(800);
    expect(restingPoint(points, 2400, 1300, -1100)).toBe(1600);
  });
  it("un élan plus long va plus loin : la page ne retient personne", () => {
    expect(restingPoint(points, 0, 1300, 1300)).toBe(1600);
    expect(restingPoint(points, 2700, 1100, -1600)).toBe(800);
  });
  it("un effleurement ne change pas de catégorie", () => {
    expect(restingPoint(points, 800, 804, 4)).toBe(800);
    expect(restingPoint(points, 800, 796, -4)).toBe(800);
  });
  it("un cran déjà ramené par le navigateur compte quand même", () => {
    expect(restingPoint(points, 800, 800, 100)).toBe(1600);
    expect(restingPoint(points, 800, 800, -100)).toBe(0);
    expect(restingPoint(points, 2700, 2700, 100)).toBe(2700);
  });
  it("changer d'avis en route ramène au départ", () => {
    expect(restingPoint(points, 800, 950, -50)).toBe(800);
  });
  it("s'arrête aux bouts de la page", () => {
    expect(restingPoint(points, 2400, 2700, 300)).toBe(2700);
    expect(restingPoint(points, 800, 0, -800)).toBe(0);
  });
  it("sans point d'arrêt, reste où elle est", () => {
    expect(restingPoint([], 0, 120, 120)).toBe(120);
  });
});
