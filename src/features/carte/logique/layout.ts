import type { StepId } from "@/features/preparation-sorties/logique/sortie/steps";
import type { PanelTab } from "./panel-tab";

/** Place de la carte : à côté du panneau, agrandie (panneau effacé) ou masquée (panneau plein écran). */
export type MapSize = "side" | "large" | "hidden";

/** Les onglets que l'on lit longuement : seuls ceux-là ont une carte masquable et un panneau plus large. */
export const isReadingTab = (tab: PanelTab) => tab === "sortie" || tab === "meteo";

/**
 * Ce qui s'affiche, d'après le choix de la personne. Sans choix : latérale, sauf à Équipe et Fiche
 * (dans Préparer, avec une trace) où l'on lit sans carte. Masquée ne vaut que sur un onglet de lecture.
 */
export function shownSize({ choice, tab, step, hasTrack }: { choice: MapSize | null; tab: PanelTab; step: StepId; hasTrack: boolean }): MapSize {
  const wanted = choice ?? (tab === "sortie" && hasTrack && (step === "equipe" || step === "fiche") ? "hidden" : "side");
  return wanted === "hidden" && !isReadingTab(tab) ? "side" : wanted;
}

/** Clé de la position de lecture : l'étape ne compte que dans Préparer. */
export const viewKey = (tab: PanelTab, step: StepId) => (tab === "sortie" ? `sortie:${step}` : tab);
