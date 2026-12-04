import { densify, MAX_TILES, SAMPLE_ZOOM, sampleTile, stepFor, tileKeys, tilePosition, TILE_SIZE } from "@/domain/terrain/dem";
import { draftDistanceM, elevateDraft, type DraftPoint, type Elevated } from "@/domain/outing/draw";
import type { Providers } from "@/providers";

export type ReliefResult =
  | { status: "ok"; elevated: Elevated }
  | { status: "incomplete"; missing: number }
  | { status: "too-wide" }
  | { status: "failed" };

/** Pixels RGBA d'une tuile du relief, ou `null` si elle n'a pas pu être lue. */
export type TileReader = (url: string) => Promise<Uint8ClampedArray | null>;

export const readTileInBrowser: TileReader = async (url) => {
  try {
    const response = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(15_000) });
    if (!response.ok) return null;
    // Sans conversion de couleur : un pixel Terrarium doit rester exactement ce qu'il est.
    const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    const canvas = document.createElement("canvas");
    canvas.width = TILE_SIZE;
    canvas.height = TILE_SIZE;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, TILE_SIZE, TILE_SIZE);
    return context.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
  } catch (error) {
    console.warn("Tuile de relief illisible", error);
    return null;
  }
};

const tileUrl = (template: string, z: number, x: number, y: number) => template.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));

/**
 * Les tuiles de relief déjà utilisées par la carte : seules les coordonnées de tuiles partent chez le fournisseur,
 * jamais la trace. Le zoom ne dépasse pas celui du service.
 */
export async function elevateFromRelief(list: DraftPoint[], terrain: Providers["terrain"], read: TileReader = readTileInBrowser): Promise<ReliefResult> {
  if (!terrain.enabled || list.length < 2) return { status: "failed" };
  const zoom = Math.min(SAMPLE_ZOOM, terrain.maxzoom);
  const keys = tileKeys(densify(list, stepFor(draftDistanceM(list))), zoom);
  if (keys.size > MAX_TILES) return { status: "too-wide" };
  const tiles = new Map<string, Uint8ClampedArray | null>();
  await Promise.all(
    [...keys].map(async (key) => {
      const [z, x, y] = key.split("/").map(Number);
      tiles.set(key, await read(tileUrl(terrain.tiles, z, x, y)));
    }),
  );
  const sampleAt = ({ lat, lon }: { lat: number; lon: number }) => {
    const { x, y, px, py } = tilePosition(lat, lon, zoom);
    const data = tiles.get(`${zoom}/${x}/${y}`);
    return data ? sampleTile(data, px, py) : null;
  };
  const elevated = elevateDraft(list, sampleAt);
  return elevated.missing > 0 ? { status: "incomplete", missing: elevated.missing } : { status: "ok", elevated };
}
