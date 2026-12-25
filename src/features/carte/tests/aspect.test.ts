import { describe, expect, it } from "vitest";
import { ASPECT_COLORS, ASPECT_MIN_SLOPE, ASPECTS, aspectRaster, metersPerPixel, sectorOf } from "@/features/carte/relief/aspect";

const SIZE = 16;
/** Tuile Terrarium d'un plan incliné : `east` et `north` en mètres de dénivelé par mètre vers l'est et vers le nord. */
function plane(east: number, north: number, res: number) {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      // y croît vers le sud.
      const meters = 2000 + east * x * res - north * y * res;
      const v = Math.round((meters + 32768) * 256);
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
const colour = (name: (typeof ASPECTS)[number]) => [...ASPECT_COLORS[name], 255];

describe("orientation des versants calculée sur le relief", () => {
  it("huit secteurs de 45°, nord centré sur 0°", () => {
    expect([0, 22, 23, 90, 180, 270, 337, 338].map(sectorOf)).toEqual(["N", "N", "NE", "E", "S", "W", "NW", "N"]);
  });

  it("un versant qui descend vers chaque direction prend la couleur de son secteur", () => {
    const res = 10;
    const steep = Math.tan((35 * Math.PI) / 180);
    // Le versant regarde du côté où il descend.
    expect(centre(aspectRaster(plane(0, steep, res), SIZE, res))).toEqual(colour("S"));
    expect(centre(aspectRaster(plane(0, -steep, res), SIZE, res))).toEqual(colour("N"));
    expect(centre(aspectRaster(plane(steep, 0, res), SIZE, res))).toEqual(colour("W"));
    expect(centre(aspectRaster(plane(-steep, 0, res), SIZE, res))).toEqual(colour("E"));
    const diagonal = steep / Math.SQRT2;
    expect(centre(aspectRaster(plane(-diagonal, -diagonal, res), SIZE, res))).toEqual(colour("NE"));
    expect(centre(aspectRaster(plane(diagonal, diagonal, res), SIZE, res))).toEqual(colour("SW"));
  });

  it("sous le seuil de pente, rien n'est coloré : un replat n'a pas d'orientation lisible", () => {
    const res = 10;
    const gentle = Math.tan(((ASPECT_MIN_SLOPE - 3) * Math.PI) / 180);
    expect(centre(aspectRaster(plane(0, gentle, res), SIZE, res))[3]).toBe(0);
    expect(centre(aspectRaster(plane(0, 0, res), SIZE, res))[3]).toBe(0);
  });

  it("la taille d'un pixel suit la latitude et le zoom", () => {
    expect(metersPerPixel(0, 0, 512)).toBeCloseTo(78271.5, 0);
    expect(metersPerPixel(45, 12, 512)).toBeCloseTo(13.5, 1);
  });

  it("couleurs distinctes, sans jaune, orange ni rouge du bulletin d'avalanche", () => {
    const all = ASPECTS.map((a) => ASPECT_COLORS[a].join(","));
    expect(new Set(all).size).toBe(8);
    for (const [r, g, b] of ASPECTS.map((a) => ASPECT_COLORS[a])) expect(r > 180 && b < 120, `${r},${g},${b}`).toBe(false);
  });
});
