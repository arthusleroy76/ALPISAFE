/**
 * Groupes de couches du fond « Topo Alpes ». Le fond IGN est une image : ses détails ne se désactivent pas.
 * `from` : premier zoom où les tuiles portent ces objets (relevé le 30/11/2026 sur sept secteurs alpins).
 */
export const LAYER_GROUPS = [
  { id: "paths", label: "Sentiers et pistes" },
  { id: "peaks", label: "Sommets et cols" },
  { id: "huts", label: "Refuges et cabanes" },
  { id: "water-points", label: "Points d’eau (fontaines)", from: 14 },
  { id: "shelters", label: "Abris, abribus compris", from: 14 },
  { id: "ridges", label: "Crêtes et arêtes", from: 13 },
  { id: "contours", label: "Courbes de niveau" },
  { id: "hillshade", label: "Relief ombré" },
  { id: "glaciers", label: "Glaciers" },
  { id: "water", label: "Lacs et cours d'eau" },
  { id: "forest", label: "Forêts" },
  { id: "roads", label: "Routes" },
  { id: "parking", label: "Parkings" },
  { id: "transit", label: "Gares et arrêts de bus", from: 12, detail: "gares dès le zoom 12, bus dès le zoom 14" },
  { id: "lifts", label: "Remontées mécaniques et leurs stations" },
] as const;

export type LayerGroupId = (typeof LAYER_GROUPS)[number]["id"] | "slopes" | "aspects" | "computedSlopes" | "ignTraces" | "ignRelief" | "swissRoutes" | "glacierOutlines1973" | "glacierOutlines2023";
export type LayerVisibility = Record<LayerGroupId, boolean>;

export const DEFAULT_LAYERS: LayerVisibility = {
  paths: true, peaks: true, huts: true, contours: true, hillshade: true, glaciers: true, water: true, forest: true, roads: true, parking: false, lifts: true,
  "water-points": false, shelters: false, ridges: false, transit: false,
  // Carte des pentes de l'IGN : par-dessus les deux fonds, hors des groupes de Topo Alpes.
  slopes: false,
  // Orientation des versants calculée sur le relief : par-dessus les deux fonds, tout l'arc alpin.
  aspects: false,
  computedSlopes: false,
  // Traces hivernales et relief LiDAR de l'IGN : images demandées seulement une fois la case cochée.
  ignTraces: false,
  ignRelief: false,
  swissRoutes: false,
  // Contours des glaciers de Suisse (GLAMOS) : fichiers préparés à l'avance, chargés au premier clic seulement.
  glacierOutlines1973: false,
  glacierOutlines2023: false,
};
