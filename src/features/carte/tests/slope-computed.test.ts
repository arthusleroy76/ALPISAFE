import { describe, expect, it } from "vitest";
import { SLOPE_CLASSES } from "@/features/carte/logique/slopes";
import { COMPUTED_SLOPES_MIN_ZOOM, slopeClassOf, slopeRaster } from "@/features/carte/relief/slope";

const SIZE = 16;
/** Tuile Terrarium d'un plan qui monte vers l'est avec la pente donnée, en degrés. */
function plane(degrees: number, res: number) {
  const rise = Math.tan((degrees * Math.PI) / 180);
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const v = Math.round((2000 + rise * x * res + 32768) * 256);
      const i = (y * SIZE + x) * 4;
      data[i] = Math.floor(v / 65536);
      data[i + 1] = Math.floor(v / 256) % 256;
      data[i + 2] = v % 256;
      data[i + 3] = 255;
    }
  }
  return data;
}
const centre = (raster: Uint8ClampedArray) => Array.from(raster.slice(((SIZE / 2) * SIZE + SIZE / 2) * 4, ((SIZE / 2) * SIZE + SIZE / 2) * 4 + 4));
const hex = (colour: string) => [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));

describe("pentes calculées sur le relief, hors de la carte de l'IGN", () => {
  it("les classes de l'IGN : 30, 35, 40 et 45°", () => {
    expect([29.9, 30, 34.9, 35, 40, 44.9, 45, 70].map((d) => slopeClassOf(d)?.from ?? null)).toEqual([null, 30, 30, 35, 40, 40, 45, 45]);
  });

  it("chaque plan prend la couleur de sa classe ; plus doux que 30°, rien", () => {
    const res = 10;
    expect(centre(slopeRaster(plane(25, res), SIZE, res))[3]).toBe(0);
    for (const [degrees, from] of [[32, 30], [37, 35], [42, 40], [55, 45]] as const) {
      const expected = SLOPE_CLASSES.find((c) => c.from === from)!;
      expect(centre(slopeRaster(plane(degrees, res), SIZE, res))).toEqual([...hex(expected.swatch), 255]);
    }
  });

  it("la même pente vue sur une grille plus grossière n'est pas exagérée", () => {
    // Un plan est un plan : la taille du pixel ne change pas sa pente.
    expect(centre(slopeRaster(plane(37, 30), SIZE, 30))).toEqual(centre(slopeRaster(plane(37, 5), SIZE, 5)));
  });

  it("pas avant le zoom 12 : en dessous, la grille du relief adoucit les pentes", () => {
    expect(COMPUTED_SLOPES_MIN_ZOOM).toBe(12);
  });
});
