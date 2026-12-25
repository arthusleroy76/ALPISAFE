import { forecastDayOf, type DayLevel, type Observation } from "@/features/alertes/logique/changes";
import { braLevelForDay } from "@/features/meteo-avalanches/avalanches/logique/bra-bulletin";
import { bulletinAt } from "@/features/meteo-avalanches/avalanches/logique/common";
import { parseGpx } from "@/shared/gpx/parse";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { providers } from "@/shared/providers";
import { fetchBulletin, fetchEuregioBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche";
import { fetchBra } from "@/features/meteo-avalanches/avalanches/donnees/bra";
import type { BraAnswer } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";
import { fetchForecast } from "@/features/meteo-avalanches/meteo/donnees/weather";

/**
 * L'état actuel des sources pour une sortie suivie : les mêmes demandes que la synthèse de la sortie, vers les
 * mêmes fournisseurs, et rien d'autre. Une source en panne ou qui ne couvre pas le départ reste absente.
 * Le bulletin de Météo-France ne se déduit pas d'un point (aucun contour de massif) : il n'est suivi que pour le massif
 * que la personne a choisi, et seul son niveau du jour de la sortie est comparé.
 */
export const FRENCH_SOURCE = "Météo-France";

/** Niveau du bulletin du massif pour le jour de la sortie ; `null` sans date, sans bulletin ou hors de ce jour. */
export async function observeFrenchLevel(massif: number, date: string, ask: (massif: number) => Promise<BraAnswer> = fetchBra, now = Date.now()): Promise<DayLevel | null> {
  if (!date) return null;
  try {
    const answer = await ask(massif);
    return answer.status === "ok" ? braLevelForDay(answer.bulletin, date, now) : null;
  } catch {
    return null;
  }
}

export async function observeOuting(outing: SavedOuting, massif: number | null = null): Promise<Observation> {
  const observation: Observation = { bulletins: {}, forecast: null };
  let start: { lat: number; lng: number };
  if (!outing.main) return observation;
  try {
    const first = parseGpx(outing.main.text).segments[0]?.points[0];
    if (!first) return observation;
    start = { lat: first.lat, lng: first.lon };
  } catch {
    return observation;
  }
  const date = outing.details.date;
  await Promise.all([
    ...([["SLF", providers.avalanche.enabled, fetchBulletin], ["Euregio", providers.euregio.enabled, fetchEuregioBulletin]] as const).map(async ([name, enabled, ask]) => {
      if (!enabled) return;
      const answer = await ask();
      const found = answer.status === "ok" ? bulletinAt(answer.bulletins, start) : null;
      if (found) observation.bulletins[name] = found.publishedAt;
    }),
    (async () => {
      if (massif === null || !date) return;
      const level = await observeFrenchLevel(massif, date);
      if (level) observation.levels = { [FRENCH_SOURCE]: level };
    })(),
    (async () => {
      if (!providers.weather.enabled || !date) return;
      const answer = await fetchForecast(start);
      if (answer.status === "ok") observation.forecast = forecastDayOf(answer.forecast, date, answer.askedAt);
    })(),
  ]);
  return observation;
}
