import { forecastDayOf, type Observation } from "@/domain/alerts/changes";
import { bulletinAt } from "@/domain/avalanche/common";
import { parseGpx } from "@/domain/gpx/parse";
import type { SavedOuting } from "@/domain/outing/saved";
import { providers } from "@/providers";
import { fetchBulletin, fetchEuregioBulletin } from "./avalanche";
import { fetchForecast } from "./weather";

/**
 * L'état actuel des sources pour une sortie suivie : les mêmes demandes que la synthèse de la sortie, vers les
 * mêmes fournisseurs, et rien d'autre. Une source en panne ou qui ne couvre pas le départ reste absente.
 * Le bulletin de Météo-France n'est pas suivi ici : la sortie ne garde pas de massif.
 */
export async function observeOuting(outing: SavedOuting): Promise<Observation> {
  const observation: Observation = { bulletins: {}, forecast: null };
  let start: { lat: number; lng: number };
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
      if (!providers.weather.enabled || !date) return;
      const answer = await fetchForecast(start);
      if (answer.status === "ok") observation.forecast = forecastDayOf(answer.forecast, date, answer.askedAt);
    })(),
  ]);
  return observation;
}
