/**
 * Les dangers d'une sortie : la même liste à l'étape Conditions et sur « Relire ». N'importe pas les fiches
 * (`fr-dangers.ts`) : « Relire » ne les charge pas.
 */
import { readRelief, trackKey, type TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";
import { dayParts, readTop, topStale, type TopRead } from "@/features/preparation-sorties/logique/parcours/weather-top";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { hasStorm, keptForecast } from "./forecast";
import { DANGERS, selectDangers } from "./table";

/** Le terrain gardé, seulement s'il vaut pour la trace actuelle de la sortie. */
export function reliefFor(outing: Pick<SavedOuting, "main" | "prep">): TrackTerrain | undefined {
  const relief = readRelief(outing.prep?.relief);
  return relief && outing.main && relief.track === trackKey(outing.main.text) ? relief : undefined;
}

/** Les valeurs au point haut, seulement si elles ne sont pas périmées. */
export function topFor(outing: Parameters<typeof topStale>[0]): TopRead | undefined {
  return topStale(outing) ? undefined : readTop(outing.prep?.top);
}

/**
 * La trace face aux contours de glaciers lus. `true` dès qu'un contour est croisé ; `false` seulement
 * quand la lecture est complète (au moins une source a répondu, aucune n'a échoué, réponse non tronquée,
 * pas de frontière proche non lue, aucune portion non couverte) et ne croise rien ; sinon absent.
 */
export function glacierCrossing(relief: TrackTerrain | undefined): boolean | undefined {
  if (!relief) return undefined;
  const { glaciers } = relief;
  if (glaciers.crossed.length > 0) return true;
  const complete = glaciers.asked.length > 0 && glaciers.failed.length === 0 && !glaciers.truncated && glaciers.border.length === 0 && glaciers.uncoveredM === 0;
  return complete ? false : undefined;
}

export function shownDangers(outing: SavedOuting) {
  const kept = keptForecast(outing);
  const top = topFor(outing);
  const { ids, noActivity, noDate } = selectDangers({
    activity: outing.rating.activity,
    date: outing.details.date,
    period: outing.prep?.period,
    storm: (!!kept && hasStorm(kept.copy)) || !!top && dayParts(top.values).some((part) => part.storm.hours.length > 0),
    crossesGlacier: glacierCrossing(reliefFor(outing)),
  });
  // Une note écrite ne disparaît pas parce que la date ou l'activité change.
  return { dangers: DANGERS.filter(({ id }) => ids.includes(id) || outing.prep?.dangerNotes?.[id]), noActivity, noDate };
}
