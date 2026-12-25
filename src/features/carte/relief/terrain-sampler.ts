import { densify, MAX_TILES, SAMPLE_ZOOM, sampleTile, stepFor, tileKeys, tilePosition, TILE_SIZE } from "@/features/carte/relief/dem";
import { draftDistanceM, elevateDraft, type DraftPoint, type Elevated } from "@/features/preparation-sorties/logique/sortie/draw";
import type { Providers } from "@/shared/providers";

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

type LoadedTiles = { zoom: number; sampleAt: (at: { lat: number; lon: number }) => number | null };

/** Charge les tuiles de ces points (une fois chacune) ; `null` si elles sont trop nombreuses, sans rien demander. */
export async function loadTiles(points: Array<{ lat: number; lon: number }>, terrain: Providers["terrain"], read: TileReader): Promise<LoadedTiles | null> {
  const zoom = Math.min(SAMPLE_ZOOM, terrain.maxzoom);
  const keys = tileKeys(points, zoom);
  if (keys.size > MAX_TILES) return null;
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
  return { zoom, sampleAt };
}

/**
 * Les tuiles de relief déjà utilisées par la carte : seules les coordonnées de tuiles partent chez le fournisseur,
 * jamais la trace. Le zoom ne dépasse pas celui du service.
 */
export async function elevateFromRelief(list: DraftPoint[], terrain: Providers["terrain"], read: TileReader = readTileInBrowser): Promise<ReliefResult> {
  if (!terrain.enabled || list.length < 2) return { status: "failed" };
  const loaded = await loadTiles(densify(list, stepFor(draftDistanceM(list))), terrain, read);
  if (!loaded) return { status: "too-wide" };
  const elevated = elevateDraft(list, loaded.sampleAt);
  return elevated.missing > 0 ? { status: "incomplete", missing: elevated.missing } : { status: "ok", elevated };
}

export type LinesReliefResult =
  | { status: "ok" | "incomplete"; elevations: Array<Array<number | null>> }
  | { status: "too-wide" }
  | { status: "failed" };

/**
 * L'altitude du relief à chaque point de lignes déjà tracées (sans densifier ni ajouter de point).
 * Un point sans valeur lisible reste `null` : rien n'est inventé.
 */
export async function elevateLines(lines: Array<Array<{ lat: number; lon: number }>>, terrain: Providers["terrain"], read: TileReader = readTileInBrowser): Promise<LinesReliefResult> {
  const all = lines.flat();
  if (!terrain.enabled || all.length === 0) return { status: "failed" };
  const loaded = await loadTiles(all, terrain, read);
  if (!loaded) return { status: "too-wide" };
  const elevations = lines.map((line) =>
    line.map((at) => {
      const value = loaded.sampleAt(at);
      return value === null || !Number.isFinite(value) ? null : Math.round(value);
    }),
  );
  return { status: elevations.some((line) => line.includes(null)) ? "incomplete" : "ok", elevations };
}
