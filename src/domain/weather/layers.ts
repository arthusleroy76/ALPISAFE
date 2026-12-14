/**
 * Couches météo animées de la carte : prévisions du DWD (WMS) et radar RainViewer. Éteintes par défaut,
 * une à la fois. Conception : `docs/superpowers/specs/2026-12-14-couches-meteo-animees-design.md`.
 */

export type WeatherLayerId = "radar" | "rain" | "snow" | "wind" | "temp";

export type WeatherLayerDef = {
  id: WeatherLayerId;
  label: string;
  source: "dwd" | "rainviewer";
  nature: "observation" | "prevision";
  /** Nom de la couche WMS du DWD ; absent pour RainViewer. */
  layer?: string;
  /** Maille du modèle, à afficher dans la barre de temps. */
  mesh: string;
  attributionText: string;
  attributionUrl: string;
};

/** Pourquoi une image ne dit pas tout, selon la nature de la couche : dit dans la barre de temps. */
export const WEATHER_LIMITS: Record<WeatherLayerDef["nature"], string> = {
  prevision: "Calcul de modèle sur une maille de plusieurs kilomètres : pas une valeur sur une crête, et une valeur à la maille, pas au point.",
  observation: "Observation passée, pas une prévision. Le relief masque le faisceau dans les vallées alpines, et le zoom est limité. Données radar : disponibilité non garantie par le service.",
};

const DWD_ATTRIBUTION = { attributionText: "Source : Deutscher Wetterdienst (DWD), CC BY 4.0", attributionUrl: "https://www.dwd.de/DE/service/rechtliche_hinweise/rechtliche_hinweise_node.html" };
const RAINVIEWER_ATTRIBUTION = { attributionText: "Weather data by RainViewer", attributionUrl: "https://www.rainviewer.com/api.html" };

export const WEATHER_LAYERS: WeatherLayerDef[] = [
  { id: "radar", label: "Radar des précipitations, 2 dernières heures (RainViewer)", source: "rainviewer", nature: "observation", mesh: "Mailles du radar RainViewer", ...RAINVIEWER_ATTRIBUTION },
  { id: "rain", label: "Pluie sur 1 h, prévision ICON-EU (DWD)", source: "dwd", nature: "prevision", layer: "dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H", mesh: "ICON-EU, maille 6,5 km", ...DWD_ATTRIBUTION },
  { id: "snow", label: "Neige cumulée depuis le dernier calcul, prévision ICON-EU (DWD)", source: "dwd", nature: "prevision", layer: "dwd:Icon-eu_reg00625_fd_sl_TOTSNOW", mesh: "ICON-EU, maille 6,5 km", ...DWD_ATTRIBUTION },
  { id: "wind", label: "Vent à 10 m, prévision ICON mondial (DWD)", source: "dwd", nature: "prevision", layer: "dwd:Icon_reg025_fd_sl_UV10M", mesh: "ICON mondial, maille 13 km", ...DWD_ATTRIBUTION },
  { id: "temp", label: "Température à 2 m, prévision ICON mondial (DWD)", source: "dwd", nature: "prevision", layer: "dwd:Icon_reg025_fd_sl_T2M", mesh: "ICON mondial, maille 13 km", ...DWD_ATTRIBUTION },
];

export const weatherLayerById = (id: WeatherLayerId): WeatherLayerDef => WEATHER_LAYERS.find((layer) => layer.id === id)!;

/** 24 images, toutes les heures, à partir de l'heure ronde en cours (UTC) : ISO 8601, sans millisecondes. */
export const DWD_FRAME_COUNT = 24;
export function dwdFrames(now: Date): string[] {
  const hour = Math.floor(now.getTime() / 3_600_000) * 3_600_000;
  return Array.from({ length: DWD_FRAME_COUNT }, (_, i) => new Date(hour + i * 3_600_000).toISOString().replace(/\.\d{3}Z$/, "Z"));
}

/** Tuile WMS du DWD, en EPSG:3857, 256 px, PNG transparent, à l'heure demandée. */
export function dwdTileUrl(base: string, layer: string, time: string): string {
  return `${base}?service=WMS&version=1.3.0&request=GetMap&layers=${layer}&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=256&height=256&bbox={bbox-epsg-3857}&time=${time}`;
}

/** Image de légende publiée par le DWD pour cette couche. */
export function dwdLegendUrl(base: string, layer: string): string {
  return `${base}?service=WMS&version=1.3.0&request=GetLegendGraphic&format=image/png&layer=${layer}`;
}

export type RainviewerFrame = { time: number; path: string };
export type RainviewerData = { host: string; frames: RainviewerFrame[] };

/** Seul cet hôte a été vérifié : une réponse qui en donne un autre est refusée entière. */
export const RAINVIEWER_HOST = "https://tilecache.rainviewer.com";
/** Au-delà, les tuiles sont agrandies (relevé le 14/12/2026). */
export const RAINVIEWER_MAXZOOM = 7;

/** Lit `radar.past` de la réponse de RainViewer ; `null` si la réponse ne ressemble pas à ce qu'on attend. */
export function parseRainviewer(raw: unknown): RainviewerData | null {
  if (!raw || typeof raw !== "object") return null;
  const { host, radar } = raw as { host?: unknown; radar?: unknown };
  if (host !== RAINVIEWER_HOST) return null;
  if (!radar || typeof radar !== "object") return null;
  const past = (radar as { past?: unknown }).past;
  if (!Array.isArray(past)) return null;
  const frames: RainviewerFrame[] = [];
  for (const item of past) {
    if (!item || typeof item !== "object") return null;
    const { time, path } = item as { time?: unknown; path?: unknown };
    if (typeof time !== "number" || typeof path !== "string") return null;
    frames.push({ time, path });
  }
  frames.sort((a, b) => a.time - b.time);
  return { host, frames };
}

/** Palette 2 « Universal Blue », lissée, neige incluse. */
export function rainviewerTileUrl(host: string, path: string): string {
  return `${host}${path}/256/{z}/{x}/{y}/2/1_1.png`;
}
