import { CHECKPOINT_NAME_MAX, type Checkpoint } from "./checkpoints";
import { readDetails, type Details } from "./details";
import { ACTIVITIES, EMPTY_RATING, GRADE_MAX, scaleOf, SOURCE_MAX, type Rating } from "./rating";
import { DEFAULT_TIMING, type Timing } from "./schedule";
import type { TrackPrep } from "./swap";
import { EMPTY_PLAN_B, PLAN_B_NOTE_MAX, type PlanB } from "./turnaround";

export const SAVED_VERSION = 1;
export const TITLE_MAX = 120;

/** Une sortie gardée sur l'appareil à la demande de la personne : ses fichiers GPX et ce qu'elle a saisi. */
export type SavedOuting = {
  version: typeof SAVED_VERSION;
  id: string;
  savedAt: string;
  title: string;
  main: { fileName: string; text: string; demo: boolean };
  /** `prep` et `demo` : présents quand la variante a déjà été le plan principal. */
  variant: { fileName: string; text: string; demo?: boolean; prep?: TrackPrep } | null;
  timing: Timing;
  checkpoints: Checkpoint[];
  tooFar: number;
  planB: PlanB;
  rating: Rating;
  details: Details;
};

type Node = Record<string, unknown>;
const node = (value: unknown): Node => (value && typeof value === "object" ? (value as Node) : {});
const isText = (value: unknown): value is string => typeof value === "string";
const text = (value: unknown, max: number) => (isText(value) ? value.slice(0, max) : "");

function readTiming(value: unknown): Timing {
  const timing = node(value);
  const pace = node(timing.pace);
  const { start, pause } = timing;
  const { flatKmH, ascentMH, descentMH } = pace;
  if (!isText(start) || !isText(pause) || !isText(flatKmH) || !isText(ascentMH) || !isText(descentMH)) return DEFAULT_TIMING;
  return { start, pause, pace: { flatKmH, ascentMH, descentMH } };
}

function readCheckpoint(value: unknown): Checkpoint[] {
  const { id, index, name, origin } = node(value);
  const valid = isText(id) && isText(name) && Number.isInteger(index) && (index as number) >= 0 && (origin === "fichier" || origin === "ajout");
  return valid ? [{ id, index: index as number, name: name.slice(0, CHECKPOINT_NAME_MAX), origin }] : [];
}

const readCount = (value: unknown) => (Number.isInteger(value) && (value as number) >= 0 ? (value as number) : 0);
const readCheckpoints = (value: unknown) => (Array.isArray(value) ? value.flatMap(readCheckpoint) : []);

/** Les sorties enregistrées avant les référentiels s'ouvrent sans en avoir un. */
function readRating(value: unknown): Rating {
  if (!value) return EMPTY_RATING;
  const rating = node(value);
  const activity = ACTIVITIES.find((a) => a.id === rating.activity)?.id ?? "";
  return { activity, scale: scaleOf(activity, rating.scale), grade: text(rating.grade, GRADE_MAX), source: text(rating.source, SOURCE_MAX) };
}

function readVariant(value: unknown): SavedOuting["variant"] {
  const { fileName, text: content, demo, prep } = node(value);
  if (!isText(fileName) || !isText(content)) return null;
  const kept = prep && typeof prep === "object" ? node(prep) : null;
  const turn = node(kept?.turn);
  return {
    fileName,
    text: content,
    ...(demo === true && { demo }),
    ...(kept && { prep: { checkpoints: readCheckpoints(kept.checkpoints), tooFar: readCount(kept.tooFar), turn: { checkpoint: text(turn.checkpoint, 40), limit: text(turn.limit, 5) } } }),
  };
}

/** Relit une sortie venue du stockage : ce qui est abîmé est écarté, une sortie sans trace est refusée. */
export function readSavedOuting(value: unknown): SavedOuting | null {
  const data = node(value);
  const main = node(data.main);
  if (data.version !== SAVED_VERSION || !isText(data.id) || !data.id || !isText(data.savedAt) || !isText(main.fileName) || !isText(main.text)) return null;
  const planB = data.planB && typeof data.planB === "object" ? node(data.planB) : null;
  return {
    version: SAVED_VERSION,
    id: data.id,
    savedAt: data.savedAt,
    title: text(data.title, TITLE_MAX) || "Sortie sans nom",
    main: { fileName: main.fileName, text: main.text, demo: main.demo === true },
    variant: readVariant(data.variant),
    timing: readTiming(data.timing),
    checkpoints: readCheckpoints(data.checkpoints),
    tooFar: readCount(data.tooFar),
    planB: planB ? { checkpoint: text(planB.checkpoint, 40), limit: text(planB.limit, 5), note: text(planB.note, PLAN_B_NOTE_MAX) } : EMPTY_PLAN_B,
    rating: readRating(data.rating),
    // Absents des sorties enregistrées avant leur ajout : la sortie s'ouvre quand même.
    details: readDetails(data.details),
  };
}
