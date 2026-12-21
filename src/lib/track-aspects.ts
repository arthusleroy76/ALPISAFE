import { densify, stepFor } from "@/domain/terrain/dem";
import { trackAspects } from "@/domain/outing/synthesis";
import type { Aspect } from "@/domain/terrain/aspect";
import type { ParsedGpx } from "@/domain/gpx/types";
import type { Providers } from "@/providers";
import { loadTiles, readTileInBrowser, type TileReader } from "./terrain-sampler";

export type AspectsUnderTrack = { status: "ok"; aspects: Aspect[]; at: number } | { status: "failed" };

/**
 * Les versants raides sous la trace, lus dans les tuiles de relief déjà utilisées par la carte.
 * Seules les coordonnées de tuiles partent chez le fournisseur, jamais la trace. Rien n'est deviné quand les tuiles manquent.
 */
export async function aspectsUnderTrack(gpx: ParsedGpx, distanceM: number, terrain: Providers["terrain"], read: TileReader = readTileInBrowser, now = Date.now): Promise<AspectsUnderTrack> {
  const step = stepFor(distanceM);
  const dense = gpx.segments.flatMap((segment) => densify(segment.points.map(({ lat, lon }) => ({ lat, lon })), step));
  if (!terrain.enabled || dense.length < 2) return { status: "failed" };
  const loaded = await loadTiles(dense, terrain, read);
  if (!loaded) return { status: "failed" };
  const { aspects, unreadable } = trackAspects(dense, loaded.sampleAt);
  return unreadable === dense.length ? { status: "failed" } : { status: "ok", aspects, at: now() };
}
