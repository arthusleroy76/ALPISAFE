/** Une photo redessinée dans le navigateur : plus petite, et sans aucune métadonnée, position comprise. */
const MAX_SIDE_PX = 1600;
export const PHOTO_MAX_BYTES = 600_000;

const encode = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

/** `null` : ce navigateur ne lit pas ce format. */
export async function shrinkPhoto(file: File): Promise<Blob | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;
  let scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
  let quality = 0.85;
  for (;;) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    // Le JPEG n'a pas de transparence : sans fond, une image détourée deviendrait noire.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const photo = await encode(canvas, quality);
    if (!photo || photo.size <= PHOTO_MAX_BYTES) {
      bitmap.close();
      return photo;
    }
    if (quality > 0.55) quality -= 0.15;
    else scale *= 0.8;
  }
}
