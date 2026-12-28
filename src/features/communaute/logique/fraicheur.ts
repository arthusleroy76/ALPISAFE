/** Durée de mise en avant de chaque phénomène : une règle d'affichage, aucune durée officielle. */
import { DIFFICULTIES, SIGNS, type Observation, type Sign, type Difficulty } from "./observation";

export type Kind = Sign | Difficulty | "visibility" | "wind";

const HOUR_MS = 3_600_000;
const SAME_DAY = 0;
const HOURS: Record<Kind, number> = {
  visibility: SAME_DAY, wind: SAME_DAY, ford: SAME_DAY,
  newSnow: 48, ice: 48, deepSnow: 48,
  windSlab: 72, woum: 72, cracks: 72, wet: 72,
  avalanche: 168, glide: 168, carrying: 168, rockfall: 168, crevasse: 168, pathCut: 168, closure: 168, hut: 168, water: 168, cable: 168,
};
/** Départ le plus tardif possible, en jours avant l'observation. */
const RELEASE_DAYS = { today: 0, unknown: 0, yesterday: 1, before: 2 } as const;

/** Phénomènes renseignés, « non » compris, dans l'ordre d'affichage. */
export const kindsOf = (observation: Observation): Kind[] => [
  ...SIGNS.filter((sign) => observation.signs[sign]),
  ...(observation.visibility ? ["visibility" as const] : []),
  ...(observation.wind ? ["wind" as const] : []),
  ...DIFFICULTIES.filter((difficulty) => observation.difficulties.includes(difficulty)),
];

/** Les « oui » : signes vus et difficultés rencontrées. Eux seuls font un repère sur la carte. */
export const sightings = (observation: Observation): Kind[] => [
  ...SIGNS.filter((sign) => observation.signs[sign] === "yes"),
  ...observation.difficulties,
];

export function daysAgo(iso: string, now: number): number {
  const day = (time: number) => {
    const date = new Date(time);
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  };
  return Math.round((day(now) - day(Date.parse(iso))) / (24 * HOUR_MS));
}

export function isRecent(kind: Kind, observation: Observation, now: number): boolean {
  if (HOURS[kind] === SAME_DAY) return daysAgo(observation.observedAt, now) <= 0;
  const release = kind === "avalanche" ? RELEASE_DAYS[observation.avalanche.age] : 0;
  return now - Date.parse(observation.observedAt) + release * 24 * HOUR_MS <= HOURS[kind] * HOUR_MS;
}

export const isOld = (observation: Observation, now: number, kinds: Kind[] = kindsOf(observation)) =>
  !kinds.some((kind) => isRecent(kind, observation, now));
