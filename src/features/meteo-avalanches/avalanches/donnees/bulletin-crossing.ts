import { crossTrack, sourcesWithoutBulletin, type BulletinSource, type Crossing } from "@/features/meteo-avalanches/avalanches/logique/crossing";
import { densify, stepFor } from "@/features/carte/relief/dem";
import type { ParsedGpx } from "@/shared/gpx/types";
import type { Providers } from "@/shared/providers";
import { loadTiles, readTileInBrowser, type TileReader } from "@/features/carte/relief/terrain-sampler";

/** `idle` : les sources reçues dont aucun bulletin en cours ne couvre la trace. */
export type TrackCrossing = ({ result: Crossing; at: number; resolutionM: number } | { result: { status: "failed" }; at: number }) & { idle: string[] };

/** Taille au sol approximative d'un pixel du relief lu (zoom d'échantillonnage, 512 px) à cette latitude. */
const pixelM = (lat: number, zoom: number) => (40_075_017 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);

/**
 * Croise la trace avec les bulletins déjà reçus, sur le relief des tuiles déjà utilisées par la carte :
 * seules les coordonnées de tuiles partent chez le fournisseur, jamais la trace. Rien n'est deviné quand les tuiles manquent.
 */
export async function crossTrackWithBulletins(gpx: ParsedGpx, distanceM: number, sources: BulletinSource[], terrain: Providers["terrain"], read: TileReader = readTileInBrowser, now = () => Date.now()): Promise<TrackCrossing> {
  const step = stepFor(distanceM);
  const segments = gpx.segments.map((segment) => densify(segment.points.map(({ lat, lon }) => ({ lat, lon })), step)).filter((points) => points.length > 1);
  const idle = sourcesWithoutBulletin(segments, sources, now());
  if (!terrain.enabled || segments.length === 0) return { result: { status: "failed" }, at: now(), idle };
  const loaded = await loadTiles(segments.flat(), terrain, read);
  if (!loaded) return { result: { status: "failed" }, at: now(), idle };
  const result = crossTrack(segments, loaded.sampleAt, sources, now());
  return { result, at: now(), idle, resolutionM: Math.round(pixelM(segments[0][0].lat, loaded.zoom)) };
}
