import { describe, expect, it } from "vitest";
import { firstContact, type MultiPolygon } from "@/features/zones-protegees/logique/geometry";

/** Carré de 1 à 2 en longitude et latitude, avec un trou de 1,4 à 1,6. */
const square: MultiPolygon = [[
  [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]],
  [[1.4, 1.4], [1.6, 1.4], [1.6, 1.6], [1.4, 1.6], [1.4, 1.4]],
]];
const line = (...points: Array<[number, number]>) => [{ points: points.map(([lon, lat]) => ({ lon, lat })) }];

describe("contact entre un tracé et une zone", () => {
  it("un tracé qui traverse est vu, même sans aucun point dans la zone, au point d'entrée", () => {
    expect(firstContact(line([0, 1.2], [3, 1.2]), square)).toEqual([1, 1.2]);
  });

  it("un tracé entièrement dedans est vu", () => {
    expect(firstContact(line([1.1, 1.1], [1.2, 1.2]), square)).toEqual([1.1, 1.1]);
  });

  it("un tracé qui touche un coin ou longe un bord est vu", () => {
    expect(firstContact(line([0, 2], [2, 0]), square)).toEqual([1, 1]);
    expect(firstContact(line([0.5, 1], [1.5, 1]), square)).not.toBeNull();
  });

  it("le rectangle qui se chevauche ne suffit pas", () => {
    // Le rectangle de cette diagonale recouvre le coin de la zone, la ligne passe à côté.
    expect(firstContact(line([0, 1.5], [1.5, 3]), square)).toBeNull();
  });

  it("un tracé dans le trou d'une zone n'y est pas, un tracé qui en sort y est", () => {
    expect(firstContact(line([1.45, 1.45], [1.55, 1.55]), square)).toBeNull();
    expect(firstContact(line([1.5, 1.5], [1.8, 1.5]), square)).toEqual([1.6, 1.5]);
  });

  it("rien n'est ajouté entre deux segments", () => {
    expect(firstContact([...line([0, 1.2], [0.5, 1.2]), ...line([2.5, 1.2], [3, 1.2])], square)).toBeNull();
  });

  it("un point seul et une zone en plusieurs morceaux sont lus", () => {
    const two: MultiPolygon = [...square, [[[5, 5], [6, 5], [6, 6], [5, 5]]]];
    expect(firstContact(line([5.8, 5.5]), two)).toEqual([5.8, 5.5]);
    expect(firstContact([], two)).toBeNull();
  });

  it("les longues traces et les grands contours gardent le bon résultat", () => {
    const ring = Array.from({ length: 2000 }, (_, i): [number, number] => [Math.cos((i / 2000) * 2 * Math.PI), Math.sin((i / 2000) * 2 * Math.PI)]);
    const circle: MultiPolygon = [[[...ring, ring[0]]]];
    const far = Array.from({ length: 5000 }, (_, i): [number, number] => [2 + i * 1e-4, 0]);
    expect(firstContact(line(...far), circle)).toBeNull();
    expect(firstContact(line(...far, [0, 0]), circle)![0]).toBeCloseTo(1, 3);
  });
});
