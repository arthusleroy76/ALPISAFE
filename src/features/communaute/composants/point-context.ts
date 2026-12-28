/** Ce que l'appareil sait d'un point : massif (contours français) et altitude du relief. Rien n'est envoyé hors tuiles. */
import { loadTiles, readTileInBrowser } from "@/features/carte/relief/terrain-sampler";
import { findMassif } from "@/features/meteo-avalanches/avalanches/donnees/bra-massifs";
import type { Spot } from "@/features/communaute/logique/observation";
import { providers } from "@/shared/providers";

export async function massifName(point: Spot): Promise<string | null> {
  try {
    const id = await findMassif(point);
    const { MASSIFS } = await import("@/features/meteo-avalanches/avalanches/logique/bra");
    return MASSIFS.find((massif) => massif.id === id)?.name ?? null;
  } catch {
    return null;
  }
}

/** `null` quand le relief est éteint ou en panne : le champ reste à saisir. */
export async function reliefAt({ lat, lng }: Spot): Promise<number | null> {
  if (!providers.terrain.enabled) return null;
  const at = { lat, lon: lng };
  const tiles = await loadTiles([at], providers.terrain, readTileInBrowser);
  const metres = tiles?.sampleAt(at) ?? null;
  return metres !== null && Number.isFinite(metres) ? Math.round(metres) : null;
}
