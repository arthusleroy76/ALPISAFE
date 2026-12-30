import type { StepId } from "@/features/preparation-sorties/logique/sortie/steps";
import type { PanelTab } from "./panel-tab";

/** Place de la carte : à côté du panneau, agrandie (panneau effacé) ou masquée (panneau plein écran). */
export type MapSize = "side" | "large" | "hidden";

/** Les onglets que l'on lit longuement : le panneau y est plus large. */
export const isReadingTab = (tab: PanelTab) => tab === "sortie" || tab === "meteo";

/** Ce qui s'affiche, d'après le choix de la personne : sans choix, la carte est là, à côté du panneau. */
export function shownSize({ choice }: { choice: MapSize | null; tab: PanelTab }): MapSize {
  return choice ?? "side";
}

/** Clé de la position de lecture : l'étape ne compte que dans Préparer. */
export const viewKey = (tab: PanelTab, step: StepId) => (tab === "sortie" ? `sortie:${step}` : tab);
