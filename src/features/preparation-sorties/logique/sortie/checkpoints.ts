import type { TrackSegment, Waypoint } from "@/shared/gpx/types";
import { buildProfile, nearestSample, type ProfileSample } from "@/shared/trace/profile";
import { climbAlong } from "@/shared/trace/stats";
import type { Schedule } from "./schedule";

/** Un point de passage posé sur un point de la trace, venu du fichier ou ajouté par la personne. */
export type Checkpoint = { id: string; index: number; name: string; origin: "fichier" | "ajout" };

/** Au-delà, un repère du fichier n'est pas tenu pour un point de passage de la trace. */
export const NEAR_TRACK_M = 200;
export const CHECKPOINT_NAME_MAX = 60;

const km = (meters: number) => (meters / 1000).toFixed(1).replace(".", ",");
const byPassage = (list: Checkpoint[]) => [...list].sort((a, b) => a.index - b.index);

export function checkpointsFromFile(samples: ProfileSample[], waypoints: Waypoint[]): { checkpoints: Checkpoint[]; tooFar: number } {
  const checkpoints: Checkpoint[] = [];
  let tooFar = 0;
  waypoints.forEach((point, i) => {
    const near = nearestSample(samples, point.lon, point.lat);
    if (!near || near.distanceM > NEAR_TRACK_M) tooFar += 1;
    else {
      const name = point.name?.slice(0, CHECKPOINT_NAME_MAX) || `Repère au km ${km(samples[near.index].d)}`;
      checkpoints.push({ id: `fichier-${i}`, index: near.index, name, origin: "fichier" });
    }
  });
  return { checkpoints: byPassage(checkpoints), tooFar };
}

export function addCheckpoint(list: Checkpoint[], samples: ProfileSample[], index: number, name: string): Checkpoint[] {
  const number = list.reduce((max, c) => Math.max(max, c.origin === "ajout" ? Number(c.id.slice("ajout-".length)) : 0), 0) + 1;
  const clean = name.trim().slice(0, CHECKPOINT_NAME_MAX) || `Point au km ${km(samples[index].d)}`;
  return byPassage([...list, { id: `ajout-${number}`, index, name: clean, origin: "ajout" }]);
}

/** `minutes` : la durée la plus longue ; `minutesLow` : la plus courte, égale quand la règle n'en donne qu'une. */
export type Leg = { distanceM: number; ascentM: number | null; descentM: number | null; minutes: number | null; minutesLow: number | null };

/** Durée entre deux lignes : la différence se prend dans chaque règle, puis la plus courte et la plus longue. */
export function between(from: number[], to: number[]): Pick<Leg, "minutes" | "minutesLow"> {
  const gaps = to.map((minutes, i) => minutes - from[i]);
  return gaps.length ? { minutes: Math.max(...gaps), minutesLow: Math.min(...gaps) } : { minutes: null, minutesLow: null };
}

/** Une ligne de la feuille de route : valeurs cumulées depuis le départ, et l'étape qui y mène. */
export type RoadbookRow = Leg & {
  key: string;
  name: string;
  index: number;
  /** Points ajoutés ou repris du fichier qui composent la ligne (le départ et l'arrivée peuvent en absorber). */
  checkpoints: Checkpoint[];
  ele: number | null;
  leg: Leg | null;
  /** Minutes depuis le départ, règle par règle ; vide sans horaire. */
  byRule: number[];
};

export function roadbook(segments: TrackSegment[], checkpoints: Checkpoint[], schedule: Schedule | null): RoadbookRow[] {
  const samples = buildProfile(segments);
  if (samples.length === 0) return [];
  const climbs = climbAlong(segments);
  const known = samples.some((s) => s.ele !== null);
  const last = samples.length - 1;
  const at = (index: number) => checkpoints.filter((c) => c.index === index);
  const named = (base: string, list: Checkpoint[]) => [base, ...list.map((c) => c.name)].join(" · ");

  const stops = [
    { key: "depart", index: 0, name: named("Départ", at(0)), checkpoints: at(0) },
    ...byPassage(checkpoints).filter((c) => c.index > 0 && c.index < last).map((c) => ({ key: c.id, index: c.index, name: c.name, checkpoints: [c] })),
    { key: "arrivee", index: last, name: named("Arrivée", at(last)), checkpoints: at(last) },
  ];

  const rows: RoadbookRow[] = [];
  for (const stop of stops) {
    const here = {
      distanceM: samples[stop.index].d,
      ascentM: known ? climbs[stop.index].ascentM : null,
      descentM: known ? climbs[stop.index].descentM : null,
      minutes: schedule ? schedule.minutesAt(stop.index) : null,
      minutesLow: schedule ? schedule.lowMinutesAt(stop.index) : null,
      byRule: schedule ? schedule.ruleMinutesAt(stop.index) : [],
    };
    const from = rows.at(-1);
    const since = (now: number | null, before: number | null) => (now === null || before === null ? null : now - before);
    const leg: Leg | null = from
      ? { distanceM: here.distanceM - from.distanceM, ascentM: since(here.ascentM, from.ascentM), descentM: since(here.descentM, from.descentM), ...between(from.byRule, here.byRule) }
      : null;
    rows.push({ ...stop, ...here, ele: samples[stop.index].ele, leg });
  }
  return rows;
}
