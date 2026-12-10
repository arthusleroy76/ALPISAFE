/// <reference lib="webworker" />
import { aspectRaster, metersPerPixel } from "@/domain/terrain/aspect";

export type AspectRequest = { id: number; url: string; z: number; y: number };
export type AspectAnswer = { id: number; png: ArrayBuffer | null };

/** Latitude du centre d'une ligne de tuiles Web Mercator. */
const tileLat = (y: number, z: number) => {
  const n = Math.PI - (2 * Math.PI * (y + 0.5)) / 2 ** z;
  return (180 / Math.PI) * Math.atan(Math.sinh(n));
};

/** Lit la tuile de relief, calcule les orientations et répond une image PNG (nulle si la tuile manque). */
self.addEventListener("message", async (event: MessageEvent<AspectRequest>) => {
  const { id, url, z, y } = event.data;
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
    const pixels = aspectRaster(rgba, size, metersPerPixel(tileLat(y, z), z, size));
    context.putImageData(new ImageData(new Uint8ClampedArray(pixels), size, size), 0, 0);
    const png = await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer();
    self.postMessage({ id, png } satisfies AspectAnswer, [png]);
  } catch {
    self.postMessage({ id, png: null } satisfies AspectAnswer);
  }
});
