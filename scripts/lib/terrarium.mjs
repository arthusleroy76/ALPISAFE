// Lecture du modèle de terrain Mapterhorn (tuiles WebP « terrarium » de 512 px), partagée par les scripts.
import sharp from "sharp";

const TILE = 512;
const URL_TILE = (z, x, y) => `https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`;

export function terrariumSampler() {
  const cache = new Map();
  let bytes = 0;

  async function download(key, z, x, y) {
    const response = await fetch(URL_TILE(z, x, y), { headers: { "User-Agent": "generic-dev-client" } });
    if (!response.ok) throw new Error(`${key}: ${response.status}`);
    const body = Buffer.from(await response.arrayBuffer());
    bytes += body.length;
    const { data, info } = await sharp(body).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width !== TILE || info.channels !== 3) throw new Error(`tuile inattendue ${info.width}x${info.channels}`);
    return data;
  }

  function tile(z, x, y) {
    const key = `${z}/${x}/${y}`;
    if (!cache.has(key)) cache.set(key, download(key, z, x, y));
    return cache.get(key);
  }

  return {
    /** Coordonnées en pixels de la mosaïque mondiale au zoom donné. */
    world(lon, lat, z) {
      const n = 2 ** z * TILE;
      return [((lon + 180) / 360) * n, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n];
    },
    async elevationAt(px, py, z) {
      const tx = Math.floor(px / TILE);
      const ty = Math.floor(py / TILE);
      const data = await tile(z, tx, ty);
      const i = (Math.floor(py - ty * TILE) * TILE + Math.floor(px - tx * TILE)) * 3;
      return data[i] * 256 + data[i + 1] + data[i + 2] / 256 - 32768;
    },
    downloaded: () => ({ tiles: cache.size, kilobytes: Math.round(bytes / 1024) }),
  };
}
