import { WEATHER_LAYERS, type WeatherLayerId } from "@/features/meteo-avalanches/meteo/logique/layers";
import type { LayerGroupId, LayerVisibility } from "@/features/carte/style/layers";
import { providers } from "@/shared/providers";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { swissTexts } from "@/shared/i18n/fr-swiss";

export type ShownLayer = { id: LayerGroupId | "weather" | "pistes" | "photo"; label: string };

/** Ce qui est posé sur le fond de carte, à la demande : les détails du fond Topo Alpes n'en font pas partie. */
export function shownLayers({ layers, slopesAvailable, aspectsAvailable, weatherLayer, pistes, photo, swissPhoto }: {
  layers: LayerVisibility; slopesAvailable: boolean; aspectsAvailable: boolean; weatherLayer: WeatherLayerId | "none"; pistes: boolean; photo: boolean;
  /** La photo affichée est celle de swisstopo. */
  swissPhoto?: boolean;
}): ShownLayer[] {
  const added: Array<ShownLayer | false> = [
    photo && { id: "photo", label: swissPhoto ? "Photo aérienne (swisstopo)" : "Photo aérienne (IGN)" },
    providers.swissSki.enabled && layers.swissRoutes && { id: "swissRoutes", label: swissTexts.layer },
    providers.ignTraces.enabled && layers.ignTraces && { id: "ignTraces", label: "Traces de randonnée hivernale (IGN)" },
    providers.ignRelief.enabled && layers.ignRelief && { id: "ignRelief", label: "Relief fin (LiDAR HD, IGN)" },
    weatherLayer !== "none" && { id: "weather", label: WEATHER_LAYERS.find((layer) => layer.id === weatherLayer)!.label },
    slopesAvailable && layers.slopes && { id: "slopes", label: "Pentes de plus de 30° (IGN)" },
    aspectsAvailable && layers.computedSlopes && { id: "computedSlopes", label: "Pentes de plus de 30° (calculées)" },
    aspectsAvailable && layers.aspects && { id: "aspects", label: "Orientation des versants (calculée)" },
    layers.glacierOutlines1973 && { id: "glacierOutlines1973", label: "Contours des glaciers en 1973 (Suisse)" },
    layers.glacierOutlines2023 && { id: "glacierOutlines2023", label: "Contours des glaciers en 2023 (Suisse)" },
    pistes && { id: "pistes", label: frExplorateur.explore.skiPistes },
  ];
  return added.filter((layer) => layer !== false);
}
