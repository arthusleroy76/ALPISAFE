import { DEFAULT_LAYERS, type LayerVisibility } from "@/map/layers";
import type { BasemapId } from "@/domain/map/basemap";
import type { ViewMode } from "@/domain/map/view-mode";
import { parseFloatBox, type FloatBox } from "@/domain/map/float-window";

/** Seuls des choix d'affichage sont mémorisés sur l'appareil : jamais de trace, de position ni de centre de carte. */
export type Preferences = { basemap: BasemapId; mode: ViewMode; layers: LayerVisibility; float: FloatBox | null };

export const DEFAULT_PREFERENCES: Preferences = { basemap: "topo-alpes", mode: "2d", layers: DEFAULT_LAYERS, float: null };

export function parsePreferences(raw: string | null): Preferences {
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    return DEFAULT_PREFERENCES;
  }
  if (!data || typeof data !== "object") return DEFAULT_PREFERENCES;
  const value = data as { basemap?: unknown; mode?: unknown; layers?: Record<string, unknown>; float?: unknown };
  const layers: LayerVisibility = { ...DEFAULT_LAYERS };
  for (const id of Object.keys(DEFAULT_LAYERS) as Array<keyof LayerVisibility>) {
    const stored = value.layers?.[id];
    if (typeof stored === "boolean") layers[id] = stored;
  }
  return {
    basemap: value.basemap === "ign" ? "ign" : "topo-alpes",
    mode: value.mode === "3d" ? "3d" : "2d",
    layers,
    float: parseFloatBox(value.float),
  };
}

export type ThemeChoice = "auto" | "light" | "dark";

export function stepTheme(choice: ThemeChoice): ThemeChoice {
  return choice === "auto" ? "light" : choice === "light" ? "dark" : "auto";
}
