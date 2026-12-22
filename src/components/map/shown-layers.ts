import { WEATHER_LAYERS, type WeatherLayerId } from "@/domain/weather/layers";
import { fr } from "@/i18n/fr";
import type { LayerGroupId, LayerVisibility } from "@/map/layers";

export type ShownLayer = { id: LayerGroupId | "weather" | "pistes"; label: string };

/** Ce qui est posé sur le fond de carte, à la demande : les détails du fond Topo Alpes n'en font pas partie. */
export function shownLayers({ layers, slopesAvailable, aspectsAvailable, weatherLayer, pistes }: {
  layers: LayerVisibility; slopesAvailable: boolean; aspectsAvailable: boolean; weatherLayer: WeatherLayerId | "none"; pistes: boolean;
}): ShownLayer[] {
  const added: Array<ShownLayer | false> = [
    weatherLayer !== "none" && { id: "weather", label: WEATHER_LAYERS.find((layer) => layer.id === weatherLayer)!.label },
    slopesAvailable && layers.slopes && { id: "slopes", label: "Pentes de plus de 30° (IGN)" },
    aspectsAvailable && layers.computedSlopes && { id: "computedSlopes", label: "Pentes de plus de 30° (calculées)" },
    aspectsAvailable && layers.aspects && { id: "aspects", label: "Orientation des versants (calculée)" },
    layers.glacierOutlines1973 && { id: "glacierOutlines1973", label: "Contours des glaciers en 1973 (Suisse)" },
    layers.glacierOutlines2023 && { id: "glacierOutlines2023", label: "Contours des glaciers en 2023 (Suisse)" },
    pistes && { id: "pistes", label: fr.explore.skiPistes },
  ];
  return added.filter((layer) => layer !== false);
}
