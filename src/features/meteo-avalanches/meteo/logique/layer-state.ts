/** Ce qu'une couche météo animée montre à un moment : partagé par l'ancienne carte et la page « Cartes ». */
import type { RainviewerAnswer } from "@/features/meteo-avalanches/meteo/donnees/rainviewer";
import {
  dwdFrames, dwdTileUrl, EUMETVIEW_FRAME_COUNT, eumetviewFrames, eumetviewTileUrl, GIBS_DEFAULT_FRAME, GIBS_SNOW_LAYER, gibsFrames, gibsTileUrl,
  rainviewerTileUrl, WEATHER_LAYERS, type WeatherLayerDef,
} from "@/features/meteo-avalanches/meteo/logique/layers";
import type { Providers } from "@/shared/providers";

const PROVIDER = { dwd: "dwdWms", rainviewer: "rainviewer", eumetsat: "eumetview", gibs: "gibs" } as const satisfies Record<WeatherLayerDef["source"], keyof Providers>;

/** Les couches dont le service n'est pas coupé par configuration. */
export const availableWeatherLayers = (providers: Providers): WeatherLayerDef[] => WEATHER_LAYERS.filter((layer) => providers[PROVIDER[layer.source]].enabled);

/**
 * Heures demandées au choix d'une couche, et image ouverte : DWD (24 h à venir) sur la première heure, nuages (6 h passées)
 * sur la plus récente, neige (6 jours) sur la veille. Le radar tient ses heures de la réponse de RainViewer.
 */
export function layerStart(source: WeatherLayerDef["source"] | null, now: Date): { frames: string[]; index: number } {
  if (source === "dwd") return { frames: dwdFrames(now), index: 0 };
  if (source === "eumetsat") return { frames: eumetviewFrames(now), index: EUMETVIEW_FRAME_COUNT - 1 };
  if (source === "gibs") return { frames: gibsFrames(now), index: GIBS_DEFAULT_FRAME };
  return { frames: [], index: 0 };
}

/** Heure de validité de chaque image, en millisecondes. */
export function layerTimes(layer: WeatherLayerDef | null, frames: string[], radar: RainviewerAnswer | null): number[] {
  if (!layer) return [];
  if (layer.source !== "rainviewer") return frames.map((iso) => new Date(iso).getTime());
  return radar?.status === "ok" ? radar.frames.map((frame) => frame.time * 1000) : [];
}

export function layerTiles(layer: WeatherLayerDef | null, frames: string[], index: number, radar: RainviewerAnswer | null, providers: Providers): string | null {
  if (!layer) return null;
  if (layer.source === "rainviewer") return radar?.status === "ok" && radar.frames[index] ? rainviewerTileUrl(radar.host, radar.frames[index].path) : null;
  const time = frames[index];
  if (!time) return null;
  if (layer.source === "dwd") return dwdTileUrl(providers.dwdWms.url, layer.layer!, time);
  if (layer.source === "eumetsat") return eumetviewTileUrl(providers.eumetview.url, time);
  return gibsTileUrl(providers.gibs.url, GIBS_SNOW_LAYER, time);
}
