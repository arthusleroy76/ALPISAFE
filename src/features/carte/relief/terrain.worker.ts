/// <reference lib="webworker" />
import { aspectRaster, metersPerPixel } from "@/features/carte/relief/aspect";
import { slopeRaster } from "@/features/carte/relief/slope";

export type TerrainKind = "aspect" | "slope";
export type TerrainRequest = { id: number; kind: TerrainKind; url: string; z: number; y: number };
export type TerrainAnswer = { id: number; png: ArrayBuffer | null };

/** Latitude du centre d'une ligne de tuiles Web Mercator. */
const tileLat = (y: number, z: number) => {
  const n = Math.PI - (2 * Math.PI * (y + 0.5)) / 2 ** z;
  return (180 / Math.PI) * Math.atan(Math.sinh(n));
};

/** Lit la tuile de relief, calcule orientations ou pentes, et répond une image PNG (nulle si la tuile manque). */
self.addEventListener("message", async (event: MessageEvent<TerrainRequest>) => {
  const { id, kind, url, z, y } = event.data;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(String(response.status));
    const bitmap = await createImageBitmap(await response.blob());
    const size = bitmap.width;
    const canvas = new OffscreenCanvas(size, size);
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const rgba = context.getImageData(0, 0, size, size).data;
    const resolution = metersPerPixel(tileLat(y, z), z, size);
    const pixels = kind === "slope" ? slopeRaster(rgba, size, resolution) : aspectRaster(rgba, size, resolution);
    context.putImageData(new ImageData(new Uint8ClampedArray(pixels), size, size), 0, 0);
    const png = await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer();
    self.postMessage({ id, png } satisfies TerrainAnswer, [png]);
  } catch {
    self.postMessage({ id, png: null } satisfies TerrainAnswer);
  }
});
