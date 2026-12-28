/**
 * Couches météo animées de la carte : prévisions du DWD (WMS), radar RainViewer, nuages vus du satellite (EUMETView)
 * et neige vue du satellite (NASA GIBS, `2026-12-27-neige-satellite-design.md`). Éteintes par défaut,
 * une à la fois. Conception : `docs/superpowers/specs/2026-12-14-couches-meteo-animees-design.md`.
 */

export type WeatherLayerId = "clouds" | "snowcover" | "radar" | "rain" | "snow" | "wind" | "temp";

export type WeatherLayerDef = {
  id: WeatherLayerId;
  label: string;
  source: "dwd" | "rainviewer" | "eumetsat" | "gibs";
  nature: "observation" | "prevision" | "satellite" | "satellite-neige";
  /** Nom de la couche WMS du DWD ; absent pour les autres services. */
  layer?: string;
  /** Côté des tuiles demandées, 256 par défaut. */
  tileSize?: number;
  /** Opacité de la couche sur la carte, 1 par défaut : une image opaque laisse lire la carte dessous. */
  opacity?: number;
  /** Retouche des couleurs à l'affichage (MapLibre) : les tuiles ne changent pas. */
  paint?: Partial<Record<"raster-hue-rotate" | "raster-contrast" | "raster-brightness-max", number>>;
  /** Zoom au-delà duquel la tuile est agrandie plutôt que redemandée. */
  maxzoom?: number;
  /** Maille du modèle, à afficher dans la barre de temps. */
  mesh: string;
  attributionText: string;
  attributionUrl: string;
  /** Mention longue demandée par le fournisseur : dite dans « Légende » quand le crédit sur la carte doit rester court. */
  acknowledgement?: string;
};

/** Pourquoi une image ne dit pas tout, selon la nature de la couche : dit dans la barre de temps. */
export const WEATHER_LIMITS: Record<WeatherLayerDef["nature"], string> = {
  prevision: "Calcul de modèle sur une maille de plusieurs kilomètres : pas une valeur sur une crête, et une valeur à la maille, pas au point.",
  satellite: "Images satellite des 6 dernières heures, pas une prévision. De jour, la neige au sol peut ressembler à un nuage. L’image ne donne pas la hauteur des nuages, et sa maille va de quelques centaines de mètres à quelques kilomètres.",
  "satellite-neige": "La couleur peut se tromper : une ombre ou le bord d’un nuage peut passer pour de la neige. Sous la forêt, la neige peut ne pas se voir. Un pixel couvre environ 375 m : ni un couloir ni un névé. Ne dit ni l’épaisseur ni la tenue de la neige. La neige mince est moins bien détectée. L’image du jour peut manquer : recule d’un jour.",
  observation: "Observation passée, pas une prévision. Le relief masque le faisceau dans les vallées alpines, et le zoom est limité. Données radar : disponibilité non garantie par le service.",
};

const DWD_ATTRIBUTION = { attributionText: "Source : Deutscher Wetterdienst (DWD), CC BY 4.0", attributionUrl: "https://www.dwd.de/DE/service/rechtliche_hinweise/rechtliche_hinweise_node.html" };
const RAINVIEWER_ATTRIBUTION = { attributionText: "Weather data by RainViewer", attributionUrl: "https://www.rainviewer.com/api.html" };

const EUMETSAT_ATTRIBUTION = { attributionText: "Contient des données Meteosat modifiées d’EUMETSAT", attributionUrl: "https://www-cdn.eumetsat.int/files/2026-01/45173%20-%20Data_Policy.pdf" };

/** `acknowledgement` : mot pour mot la mention demandée par la documentation de GIBS (lue le 27/12/2026) ; trop longue pour le crédit d'un téléphone. */
const GIBS_ATTRIBUTION = {
  attributionText: "Imagerie : NASA GIBS (ESDIS)",
  acknowledgement: "We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS).",
  attributionUrl: "https://nasa-gibs.github.io/gibs-api-docs/",
};

/** La palette du service va du jaune au rouge, couleurs réservées au degré d'un bulletin (`docs/safety-policy.md`, règles 4 et 5) : on la montre du mauve au bleu. */
const SNOW_PAINT = { "raster-hue-rotate": 200, "raster-contrast": 0.3, "raster-brightness-max": 0.85 };

export const WEATHER_LAYERS: WeatherLayerDef[] = [
  { id: "clouds", label: "Nuages (satellite)", source: "eumetsat", nature: "satellite", tileSize: 512, opacity: 0.6, maxzoom: 7, mesh: "Satellite Meteosat MTG, image Geo Colour", ...EUMETSAT_ATTRIBUTION },
  { id: "snowcover", label: "Neige vue du satellite (VIIRS, NASA)", source: "gibs", nature: "satellite-neige", tileSize: 256, opacity: 0.7, paint: SNOW_PAINT, maxzoom: 8, mesh: "VIIRS NOAA-20, ≈ 375 m au capteur, ≈ 600 m à l’écran", ...GIBS_ATTRIBUTION },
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

/** 13 images, une toutes les 30 min sur 6 h. */
export const EUMETVIEW_FRAME_COUNT = 13;
const EUMETVIEW_STEP_MS = 30 * 60_000;
/** Une image plus récente que cela n'est pas encore servie (constaté le 18/12/2026 : retard d'environ 18 min, 500 au-delà). */
const EUMETVIEW_LAG_MS = 30 * 60_000;

/** Heures des images, de la plus ancienne à la plus récente : la dernière est « maintenant moins 30 min », arrondie à la demi-heure en dessous. */
export function eumetviewFrames(now: Date): string[] {
  const last = Math.floor((now.getTime() - EUMETVIEW_LAG_MS) / EUMETVIEW_STEP_MS) * EUMETVIEW_STEP_MS;
  return Array.from({ length: EUMETVIEW_FRAME_COUNT }, (_, i) =>
    new Date(last - (EUMETVIEW_FRAME_COUNT - 1 - i) * EUMETVIEW_STEP_MS).toISOString().replace(/\.\d{3}Z$/, "Z"));
}

/** Tuile Geo Colour de 512 px en JPEG (le service ne sert pas de PNG pour cette couche), EPSG:3857, à l'heure demandée. */
export function eumetviewTileUrl(base: string, time: string): string {
  return `${base}?service=WMS&version=1.3.0&request=GetMap&layers=mtg_fd:rgb_geocolour&styles=&format=image/jpeg&crs=EPSG:3857&width=512&height=512&bbox={bbox-epsg-3857}&time=${time}`;
}

/** Mention imposée par l'article 6.3 de la Data Policy d'EUMETSAT, avec l'année de l'image ; « modifiées » car l'image est reprojetée et rendue à moitié transparente. */
export function eumetviewAttributionText(time: string | undefined): string {
  const base = "Contient des données Meteosat modifiées d’EUMETSAT";
  return time ? `${base}, ${new Date(time).getUTCFullYear()}` : base;
}

/**
 * Fenêtre recalculée pour une page restée ouverte : sur la dernière image, on reste sur la dernière ; sinon on garde
 * l'heure regardée tant qu'elle est dans la nouvelle fenêtre, et on prend la plus ancienne image si elle en est sortie.
 */
export function eumetviewRefresh(times: string[], index: number, now: Date): { times: string[]; index: number } {
  const next = eumetviewFrames(now);
  if (times.length > 0 && next[0] === times[0]) return { times, index };
  if (times.length === 0 || index >= times.length - 1) return { times: next, index: next.length - 1 };
  const kept = next.indexOf(times[index]);
  return { times: next, index: kept === -1 ? 0 : kept };
}

/** Couche GIBS lue. NOAA-21 publie la même, non branchée : le navigateur ne sait pas qu'une image est vide. */
export const GIBS_SNOW_LAYER = "VIIRS_NOAA20_NDSI_Snow_Cover";
/** Une image par jour, de J-5 à J (jours UTC). */
export const GIBS_FRAME_COUNT = 6;
/** On ouvre sur la veille : l'image du jour est souvent encore vide. */
export const GIBS_DEFAULT_FRAME = GIBS_FRAME_COUNT - 2;

/** Jours des images, du plus ancien au plus récent : `AAAA-MM-JJ`. */
export function gibsFrames(now: Date): string[] {
  return Array.from({ length: GIBS_FRAME_COUNT }, (_, i) => new Date(now.getTime() - (GIBS_FRAME_COUNT - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

/** Tuile WMTS de GIBS en EPSG:3857, PNG transparent. Le gabarit WMTS range la ligne (y) avant la colonne (x). */
export function gibsTileUrl(base: string, layer: string, date: string): string {
  return `${base}/${layer}/default/${date}/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png`;
}
