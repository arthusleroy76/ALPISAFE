/** Groupes de couches du fond « Topo Alpes ». Le fond IGN est une image : ses détails ne se désactivent pas. */
export const LAYER_GROUPS = [
  { id: "paths", label: "Sentiers et pistes" },
  { id: "peaks", label: "Sommets et cols" },
  { id: "huts", label: "Refuges et cabanes" },
  { id: "contours", label: "Courbes de niveau" },
  { id: "hillshade", label: "Relief ombré" },
  { id: "glaciers", label: "Glaciers" },
  { id: "water", label: "Lacs et cours d'eau" },
  { id: "forest", label: "Forêts" },
  { id: "roads", label: "Routes" },
  { id: "parking", label: "Parkings" },
  { id: "lifts", label: "Remontées mécaniques" },
] as const;

export type LayerGroupId = (typeof LAYER_GROUPS)[number]["id"];
export type LayerVisibility = Record<LayerGroupId, boolean>;

export const DEFAULT_LAYERS: LayerVisibility = {
  paths: true, peaks: true, huts: true, contours: true, hillshade: true, glaciers: true, water: true, forest: true, roads: true, parking: false, lifts: true,
};
