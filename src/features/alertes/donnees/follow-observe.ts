import { forecastDayOf } from "@/features/alertes/logique/changes";
import { braDigest, bulletinDigest } from "@/features/alertes/logique/digest";
import type { DayLevel, Digest, Observation } from "@/features/alertes/logique/follow-entry";
import { braLevelForDay } from "@/features/meteo-avalanches/avalanches/logique/bra-bulletin";
import { ainevaSourceName, ARAN_SOURCE_NAME } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import { bulletinAt } from "@/features/meteo-avalanches/avalanches/logique/common";
import { parseGpx } from "@/shared/gpx/parse";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { providers } from "@/shared/providers";
import { fetchAinevaBulletin, fetchAranBulletin, fetchBulletin, fetchEuregioBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche";
import type { BulletinAnswer } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";
import { fetchBra } from "@/features/meteo-avalanches/avalanches/donnees/bra";
import type { BraAnswer } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";
import { findCoverage } from "@/features/meteo-avalanches/avalanches/donnees/italy-aran-at";
import { fetchForecast } from "@/features/meteo-avalanches/meteo/donnees/weather";

/**
 * L'état actuel des sources pour une sortie suivie : les mêmes demandes que la synthèse de la sortie, vers les
 * mêmes fournisseurs, et rien d'autre. Une source en panne ou qui ne couvre pas le départ reste absente.
 * Le bulletin de Météo-France ne se déduit pas d'un point (aucun contour de massif) : il n'est suivi que pour le massif
 * que la personne a choisi.
 */
export const FRENCH_SOURCE = "Météo-France";

/**
 * Le bulletin du massif : ses champs, et son niveau pour le jour de la sortie (`level` nul sans date ou hors de ce jour).
 * `null` : la source n'a pas répondu.
 */
export async function observeFrench(
  massif: number, date: string, ask: (massif: number) => Promise<BraAnswer> = fetchBra, now = Date.now(),
): Promise<{ digest: Digest | null; level: DayLevel | null } | null> {
  try {
    const answer = await ask(massif);
    if (answer.status === "none") return { digest: null, level: null };
    if (answer.status !== "ok") return null;
    return { digest: braDigest(answer.bulletin), level: date ? braLevelForDay(answer.bulletin, date, now) : null };
  } catch {
    return null;
  }
}

export async function observeOuting(outing: SavedOuting, massif: number | null = null): Promise<Observation> {
  const digests: NonNullable<Observation["digests"]> = {};
  const observation: Observation = { bulletins: {}, forecast: null, digests };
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
  const compare = async (name: string, ask: () => Promise<BulletinAnswer>) => {
    const answer = await ask();
    if (answer.status !== "ok") return;
    const found = bulletinAt(answer.bulletins, start);
    digests[name] = found && bulletinDigest(found);
    if (found) observation.bulletins[name] = found.publishedAt;
  };
  await Promise.all([
    providers.avalanche.enabled && compare("SLF", fetchBulletin),
    providers.euregio.enabled && compare("Euregio", fetchEuregioBulletin),
    (async () => {
      if (!providers.aineva.enabled && !providers.aran.enabled) return;
      // Contours non chargés : la source reste inconnue, comme une panne.
      const found = await findCoverage(start).catch((error) => {
        console.warn("Contours d'AINEVA et du Val d'Aran non chargés", error);
        return null;
      });
      if (found?.source === "aineva" && providers.aineva.enabled) await compare(ainevaSourceName(found.region), () => fetchAinevaBulletin(found.region));
      if (found?.source === "aran" && providers.aran.enabled) await compare(ARAN_SOURCE_NAME, fetchAranBulletin);
    })(),
    (async () => {
      if (massif === null) return;
      const french = await observeFrench(massif, date);
      if (french) digests[FRENCH_SOURCE] = french.digest;
      if (french?.level) observation.levels = { [FRENCH_SOURCE]: french.level };
    })(),
    (async () => {
      if (!providers.weather.enabled || !date) return;
      const answer = await fetchForecast(start);
      if (answer.status === "ok") observation.forecast = forecastDayOf(answer.forecast, date, answer.askedAt);
    })(),
  ]);
  return observation;
}
