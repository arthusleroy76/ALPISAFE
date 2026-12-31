import { describe, expect, it } from "vitest";
import { restingPoint, stopsOf } from "@/features/accueil/logique/snap";

describe("stopsOf : où la page peut s'arrêter", () => {
  it("pose chaque section selon son alignement, sans doublon ni dépassement", () => {
    const sections = [
      { start: 0, end: -300, align: "start" },
      { start: 500, end: 0, align: "end" },
      { start: 800, end: 800, align: "center" },
      { start: 1600, end: 1300, align: "end" },
      { start: 2000, end: 1900, align: "end" },
    ];
    expect(stopsOf(sections, 1850)).toEqual({ points: [0, 800, 1300, 1850], free: [] });
  });
  it("une section plus haute que l'écran s'arrête en haut puis en bas, et se lit librement entre les deux", () => {
    expect(stopsOf([{ start: 0, end: 0, align: "center" }, { start: 400, end: 772, align: "end" }], 772))
      .toEqual({ points: [0, 400, 772], free: [[400, 772]] });
  });
  it("un demi-pixel d'arrondi ne fait pas une section trop haute", () => {
    expect(stopsOf([{ start: 799.6, end: 800.2, align: "center" }], 2000)).toEqual({ points: [800], free: [] });
  });
});

describe("restingPoint : où la page se pose après un geste de molette", () => {
  const stops = { points: [0, 800, 1600, 2400, 2700], free: [] };

  it("un cran suffit pour la catégorie suivante, dans les deux sens", () => {
    expect(restingPoint(stops, 0, 100, 100)).toBe(800);
    expect(restingPoint(stops, 1600, 1500, -100)).toBe(800);
  });
  it("un élan qui dépasse un peu revient sur la catégorie passée", () => {
    expect(restingPoint(stops, 0, 1100, 1100)).toBe(800);
    expect(restingPoint(stops, 2400, 1300, -1100)).toBe(1600);
  });
  it("une molette tournée sans arrêt va plus loin : la page ne retient personne", () => {
    expect(restingPoint(stops, 0, 1300, 1300)).toBe(1600);
    expect(restingPoint(stops, 2700, 1100, -1600)).toBe(800);
  });
  it("l'aimantation du navigateur garde le dernier mot quand elle a posé la page plus loin", () => {
    expect(restingPoint(stops, 0, 800, 2400)).toBe(800);
  });
  it("un effleurement ne change pas de catégorie", () => {
    expect(restingPoint(stops, 800, 803, 3)).toBe(800);
    expect(restingPoint(stops, 800, 797, -3)).toBe(800);
    expect(restingPoint(stops, 800, 804, 4.0002)).toBe(1600);
  });
  it("un cran déjà ramené par le navigateur compte quand même", () => {
    expect(restingPoint(stops, 800, 800, 100)).toBe(1600);
    expect(restingPoint(stops, 800, 800, -100)).toBe(0);
    expect(restingPoint(stops, 2700, 2700, 100)).toBe(2700);
  });
  it("changer d'avis en route ramène au départ", () => {
    expect(restingPoint(stops, 800, 950, -50)).toBe(800);
  });
  it("s'arrête aux bouts de la page", () => {
    expect(restingPoint(stops, 2400, 2700, 300)).toBe(2700);
    expect(restingPoint(stops, 800, 0, -800)).toBe(0);
  });
  it("dans une section plus haute que l'écran, la molette avance ligne à ligne, puis repasse par son haut avant la voisine", () => {
    const footer = { points: [0, 400, 772], free: [[400, 772]] as [number, number][] };
    expect(restingPoint(footer, 0, 100, 100)).toBe(400);
    expect(restingPoint(footer, 400, 500, 100)).toBe(500);
    expect(restingPoint(footer, 500, 420, -80)).toBe(420);
    expect(restingPoint(footer, 420, 340, -80)).toBe(400);
    expect(restingPoint(footer, 400, 320, -80)).toBe(0);
    // Machine lente : la page n'a pas encore bougé. Elle ne saute pas ce qui reste à lire.
    expect(restingPoint(footer, 400, 400, 100)).toBe(400);
    expect(restingPoint(footer, 500, 500, 100)).toBe(500);
    expect(restingPoint(footer, 772, 772, -100)).toBe(772);
    expect(restingPoint(footer, 400, 400, -100)).toBe(0);
  });
  it("sans point d'arrêt, reste où elle est", () => {
    expect(restingPoint({ points: [], free: [] }, 0, 120, 120)).toBe(120);
  });
});
