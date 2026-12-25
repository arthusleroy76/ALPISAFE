/**
 * Dénivelé par mètre vers l'est et vers le sud de chaque pixel d'une tuile Terrarium, par la méthode de Horn (3 × 3).
 * Les bords reprennent leurs voisins intérieurs : léger écart possible au raccord des tuiles.
 */
import { terrariumMeters } from "./dem";

export function eachGradient(rgba: ArrayLike<number>, size: number, resolution: number, visit: (pixel: number, east: number, south: number) => void) {
  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i += 1) height[i] = terrariumMeters(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
  const at = (x: number, y: number) => height[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [a, b, c] = [at(x - 1, y - 1), at(x, y - 1), at(x + 1, y - 1)];
      const [d, f] = [at(x - 1, y), at(x + 1, y)];
      const [g, h, i] = [at(x - 1, y + 1), at(x, y + 1), at(x + 1, y + 1)];
      // Les lignes de l'image descendent vers le sud.
      visit(y * size + x, (c + 2 * f + i - (a + 2 * d + g)) / (8 * resolution), (g + 2 * h + i - (a + 2 * b + c)) / (8 * resolution));
    }
  }
}
