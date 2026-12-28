/** Sources dont AlpiSafe dit l'état. Les noms sont ceux du tableau de `/fr/sources`, dans son ordre. */
export const RELAYED_SOURCES = [
  { id: "slf-bulletin", name: "SLF" },
  { id: "slf-neige", name: "SLF, mesures de neige" },
  { id: "tyrol", name: "Stations de mesure du Tyrol" },
  { id: "geosphere", name: "GeoSphere Austria, stations TAWES" },
  { id: "bolzano", name: "Stations du Haut-Adige" },
  { id: "piemont", name: "Relevés de neige du Piémont" },
  { id: "trentin", name: "Stations du Trentin" },
  { id: "nivo", name: "Météo-France, postes nivo-météo" },
  { id: "euregio", name: "avalanche.report" },
  { id: "signalees", name: "avalanche.report, avalanches signalées" },
  { id: "aineva", name: "AINEVA" },
  { id: "aran", name: "Lauegi" },
  { id: "meteofrance-bulletin", name: "Météo-France" },
  { id: "webcams", name: "Windy Webcams" },
] as const;

export const BROWSER_SOURCES = [
  { id: "open-meteo", name: "Open-Meteo" },
  { id: "dwd", name: "Cartes animées (DWD)" },
  { id: "eumetsat", name: "Nuages (EUMETSAT, Meteosat)" },
  { id: "gibs", name: "Neige vue du satellite (NASA GIBS)" },
  { id: "rainviewer", name: "Radar (RainViewer)" },
  { id: "meteoswiss", name: "MétéoSuisse, stations automatiques" },
] as const;

export type RelayedId = (typeof RELAYED_SOURCES)[number]["id"];
export type BrowserId = (typeof BROWSER_SOURCES)[number]["id"];
export type SourceState = "ok" | "failed" | "off" | "untested";
export type CheckedSource = { id: RelayedId; state: SourceState; receivedAt?: number };
export type HealthReport = { checkedAt: number; sources: CheckedSource[] };
