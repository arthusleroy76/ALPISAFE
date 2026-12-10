/**
 * Orientation des versants calculée sur le relief (tuiles Terrarium), dans le navigateur.
 * Pente et orientation par la méthode de Horn (3 × 3 pixels). C'est une géométrie du modèle de terrain :
 * ni l'état de la neige, ni un danger d'avalanche. La finesse dépend du modèle de chaque pays.
 */
import { terrariumMeters } from "./dem";

export const ASPECTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export type Aspect = (typeof ASPECTS)[number];

/** Pentes plus douces : leur orientation se lit mal et n'est pas colorée. */
export const ASPECT_MIN_SLOPE = 25;
/** Sous ce zoom, un pixel couvre trop de terrain pour qu'une orientation veuille dire quelque chose. */
export const ASPECT_MIN_ZOOM = 11;

/**
 * Bleus et verts d'eau, du nord sombre au sud pâle : aucun jaune, orange ni rouge, pour ne pas évoquer
 * les degrés du bulletin d'avalanche ni la carte des pentes de l'IGN. À valider (demandes-en-attente, 4.8).
 */
export const ASPECT_COLORS: Record<Aspect, [number, number, number]> = {
  N: [8, 48, 107],
  NE: [33, 102, 172],
  E: [67, 147, 195],
  SE: [146, 197, 222],
  S: [199, 234, 229],
  SW: [128, 205, 193],
  W: [53, 151, 143],
  NW: [1, 102, 94],
};
export const ASPECT_WORDS: Record<Aspect, string> = { N: "nord", NE: "nord-est", E: "est", SE: "sud-est", S: "sud", SW: "sud-ouest", W: "ouest", NW: "nord-ouest" };

/** Secteur de 45° d'un azimut en degrés (0 = nord, sens horaire). */
export function sectorOf(bearing: number): Aspect {
  const turned = (((bearing + 22.5) % 360) + 360) % 360;
  return ASPECTS[Math.floor(turned / 45) % 8];
}

/** Taille au sol d'un pixel de tuile Web Mercator. */
export function metersPerPixel(lat: number, zoom: number, tileSize: number): number {
  return (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (tileSize * 2 ** zoom);
}

/**
 * Image RGBA de la même taille que la tuile : chaque pixel assez pentu prend la couleur de son orientation,
 * les autres restent transparents. Les bords reprennent leurs voisins intérieurs (léger écart possible au raccord).
 */
export function aspectRaster(rgba: ArrayLike<number>, size: number, resolution: number, minSlope = ASPECT_MIN_SLOPE): Uint8ClampedArray {
  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i += 1) height[i] = terrariumMeters(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
  const at = (x: number, y: number) => height[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))];
  const minTan = Math.tan((minSlope * Math.PI) / 180);
  const colors = ASPECTS.map((a) => ASPECT_COLORS[a]);
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [a, b, c] = [at(x - 1, y - 1), at(x, y - 1), at(x + 1, y - 1)];
      const [d, f] = [at(x - 1, y), at(x + 1, y)];
      const [g, h, i] = [at(x - 1, y + 1), at(x, y + 1), at(x + 1, y + 1)];
      // Dénivelé par mètre vers l'est, et vers le sud (les lignes de l'image descendent vers le sud).
      const east = (c + 2 * f + i - (a + 2 * d + g)) / (8 * resolution);
      const south = (g + 2 * h + i - (a + 2 * b + c)) / (8 * resolution);
      if (Math.hypot(east, south) < minTan) continue;
      // Le versant regarde vers où il descend : composantes est et nord de la descente.
      const bearing = (Math.atan2(-east, south) * 180) / Math.PI;
      const [r, gr, bl] = colors[ASPECTS.indexOf(sectorOf(bearing))];
      const o = (y * size + x) * 4;
      out[o] = r;
      out[o + 1] = gr;
      out[o + 2] = bl;
      out[o + 3] = 255;
    }
  }
  return out;
}
