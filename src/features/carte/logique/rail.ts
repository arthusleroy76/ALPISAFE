import type { StepId } from "@/features/preparation-sorties/logique/sortie/steps";
import type { PanelTab } from "./panel-tab";

/** Les quatre cases du parcours de la carte. « Préparer » se partage : sa fiche finale est le récapitulatif. */
export type RailId = "trace" | "meteo" | "organisation" | "recap";

export function railFor(tab: PanelTab, step: StepId): RailId | null {
  if (tab === "sortie") return step === "fiche" ? "recap" : "organisation";
  return tab === "explorer" ? null : tab;
}

export type RailInput = {
  hasTrack: boolean;
  /** Une fiche d'itinéraire est ouverte dans la recherche. */
  routeOpen: boolean;
  /** Prévision du point : `askedAt` est l'heure de la demande, `null` tant qu'aucune réponse n'est arrivée. */
  weather: { asking: boolean; askedAt: number | null } | null;
  /** Ce qui reste à renseigner dans Objectif, Itinéraire et Équipe. */
  gaps: number;
  saved: boolean;
};

const clock = (time: number) => {
  const at = new Date(time);
  return `${at.getHours()}\u00a0h\u00a0${String(at.getMinutes()).padStart(2, "0")}`;
};

/**
 * Ce que chaque case dit d'elle-même : ce qui est fait, ou ce qui reste à voir. Jamais un score ni « prêt » :
 * une préparation remplie ne dit rien du danger. Aucun texte ne reprend le nom d'une autre case.
 */
export function railStates({ hasTrack, routeOpen, weather, gaps, saved }: RailInput): Record<RailId, string> {
  return {
    trace: hasTrack ? "Trace chargée" : routeOpen ? "Fiche ouverte" : "À choisir",
    meteo: weather?.askedAt ? `Prévision demandée à ${clock(weather.askedAt)}` : weather?.asking ? "Demande en cours" : "À consulter",
    organisation: !hasTrack ? "Après la trace" : gaps ? `${gaps} point${gaps > 1 ? "s" : ""} à renseigner` : "Rien à renseigner",
    recap: !hasTrack ? "Après la trace" : saved ? "Préparation enregistrée" : "Non enregistrée",
  };
}
