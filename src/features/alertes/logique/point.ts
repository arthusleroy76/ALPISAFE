/** Le point comparé d'une sortie suivie, et ce qui arrive à son suivi quand ce point ou la date changent. */
import { checkFollow } from "@/features/alertes/logique/changes";
import type { Basis, FollowEntry, Observation } from "@/features/alertes/logique/follow-entry";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { parseGpx } from "@/shared/gpx/parse";

export const FRENCH_SOURCE = "Météo-France";

export type ComparedPoint = { lat: number; lng: number; from: "trace" | "lieu" };

/** Une trace peut peser plusieurs mégaoctets et le point se demande à chaque rendu. */
const starts = new Map<string, ComparedPoint | null>();

function trackStart(text: string): ComparedPoint | null {
  let found = starts.get(text);
  if (found === undefined) {
    try {
      const first = parseGpx(text).segments[0]?.points[0];
      found = first ? { lat: first.lat, lng: first.lon, from: "trace" } : null;
    } catch {
      found = null;
    }
    starts.set(text, found);
  }
  return found;
}

/**
 * Le premier point de la trace, sinon le lieu choisi. Une trace illisible ne retombe pas sur le lieu : un autre point
 * serait comparé sans que rien n'ait changé dans la sortie.
 */
export function comparedPoint({ main, prep }: SavedOuting): ComparedPoint | null {
  if (main) return trackStart(main.text);
  return prep?.place ? { lat: prep.place.lat, lng: prep.place.lng, from: "lieu" } : null;
}

export function snapshotBasis(outing: SavedOuting): Basis {
  const point = comparedPoint(outing);
  // Trois décimales : une centaine de mètres. Retoucher le départ de quelques mètres ne relance rien.
  return { point: point ? `${point.lat.toFixed(3)},${point.lng.toFixed(3)}` : "", date: outing.details.date };
}

const sameBasis = (a: Basis, b: Basis) => a.point === b.point && a.date === b.date;

/** Un relevé qui vient d'un point, pas seulement du massif choisi. */
const fromPoint = ({ forecast, bulletins, digests }: Observation) =>
  !!forecast || [...Object.keys(bulletins), ...Object.keys(digests ?? {})].some((source) => source !== FRENCH_SOURCE);

/**
 * L'entrée remise à zéro, relevé et alerte non lue effacés, ou `null` quand le suivi continue tel quel. Un suivi noté
 * sans repère continue, sauf si sa trace a disparu : son relevé ne vaut pas pour le lieu.
 */
export function restarted(entry: FollowEntry, outing: SavedOuting, now: number): FollowEntry | null {
  const basis = snapshotBasis(outing);
  if (entry.basis ? sameBasis(entry.basis, basis) : outing.main || !fromPoint(entry.observation)) return null;
  const { title, massif, followedAt } = entry;
  return {
    title, ...(massif !== undefined && { massif }), followedAt, checkedAt: 0, observation: { bulletins: {}, forecast: null },
    basis, restartedAt: now, lastAlertDay: null, alert: null,
  };
}

/** Ce qui valait au moment de demander aux sources. */
export type Asked = { followedAt: number; massif: number | null; basis: Basis };

const without = <T,>(record: Record<string, T> | undefined) =>
  record && Object.fromEntries(Object.entries(record).filter(([source]) => source !== FRENCH_SOURCE));

/**
 * La réponse des sources appliquée à l'entrée telle qu'elle est maintenant. `null` : le suivi a été arrêté ou repris,
 * ou la sortie a changé, pendant l'attente.
 */
export function settle(
  current: FollowEntry | undefined, asked: Asked, observation: Observation, when: { today: string; now: number },
): FollowEntry | null {
  if (!current || current.followedAt !== asked.followedAt || (current.basis && !sameBasis(current.basis, asked.basis))) return null;
  const answer = (current.massif ?? null) === asked.massif ? observation : {
    bulletins: without(observation.bulletins)!, forecast: observation.forecast,
    digests: without(observation.digests), levels: without(observation.levels),
  };
  // Le premier relevé après une remise à zéro date l'avis.
  const dated = current.restartedAt && current.checkedAt === 0 ? { ...current, restartedAt: when.now } : current;
  return { ...checkFollow(dated, answer, when), basis: asked.basis };
}
