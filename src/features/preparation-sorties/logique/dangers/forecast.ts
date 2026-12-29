/** La prévision gardée qui vaut pour la sortie. Sans les fiches : « Relire » s'en sert. */
import type { WeatherCopy } from "@/features/preparation-sorties/logique/parcours/prep";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { STORM_CODES } from "@/features/preparation-sorties/logique/parcours/weather-top";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

/** Seulement pour le lieu de la sortie, et pour sa date ou un jour de sa période. */
export function keptForecast(outing: SavedOuting): { copy: WeatherCopy; askedAt: number; day: string } | null {
  const read = outing.prep?.weather.read;
  if (!read?.copy || !outing.prep?.basis.meteo || prepStates(outing).meteo.reasons.length) return null;
  const { date } = outing.details;
  const period = outing.prep.period;
  const fits = date ? read.day === date : !!period && period.from <= read.day && read.day <= period.to;
  return fits ? { copy: read.copy, askedAt: read.askedAt, day: read.day } : null;
}

export const phenomenaOf = (copy: WeatherCopy, codes: readonly number[]) => copy.slots.flatMap((slot) => slot.phenomena).filter(({ code }) => codes.includes(code));
export const hasStorm = (copy: WeatherCopy) => phenomenaOf(copy, STORM_CODES).length > 0;
