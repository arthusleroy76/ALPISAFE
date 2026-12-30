import { CHECKPOINT_NAME_MAX, type Checkpoint } from "./checkpoints";
import { readItems, type Item } from "./checklist";
import { readDetails, type Details } from "./details";
import { readStatus, type OutingStatus } from "./status";
import { withGroup } from "@/features/preparation-sorties/logique/groupe/group";
import { readHuts, type KeptHut } from "./huts";
import { readNights, readStarts } from "./stages";
import { isDay, NOTE_MAX, readPrep, upgradeChecks, type Prep } from "@/features/preparation-sorties/logique/parcours/prep";
import { readLines, type Line } from "./pack";
import { readReport, type Report } from "./report";
import { ACTIVITIES, EMPTY_RATING, GRADE_MAX, scaleOf, SOURCE_MAX, YEAR_MAX, type ActivityId, type Rating, type TrackRating } from "./rating";
import { DEFAULT_TIMING, type Timing } from "./schedule";
import type { TrackPrep } from "./swap";
import { EMPTY_PLAN_B, PLAN_B_NOTE_MAX, type PlanB } from "./turnaround";

export const SAVED_VERSION = 1;
export const TITLE_MAX = 120;

/** Le jour où la course a été faite, ce que la personne en retient et, si elle l'écrit, son compte rendu. */
export type Done = { on: string; note: string; report?: Report };

/** Une sortie gardée sur l'appareil : ses fichiers GPX s'il y en a et ce que la personne a saisi. */
export type SavedOuting = {
  version: typeof SAVED_VERSION;
  id: string;
  savedAt: string;
  /** Dernier changement de contenu. Absent des sorties d'avant : `savedAt` en tient lieu. */
  editedAt?: string;
  /** Le jour où la personne l'a enregistrée par « Enregistrer ma préparation ». Absent : brouillon. */
  recordedAt?: string;
  title: string;
  /** Absent des sorties enregistrées avant son ajout : elles sont en préparation. */
  status: OutingStatus;
  /** `null` : jamais dite faite. La note reste quand la sortie ne l'est finalement pas. */
  done: Done | null;
  /** La sortie faite dont celle-ci repart, pour rappeler ce qui en a été retenu. */
  from?: string;
  /** `null` : brouillon du parcours « Préparer », sans tracé. */
  main: { fileName: string; text: string; demo: boolean } | null;
  /** `prep` et `demo` : présents quand la variante a déjà été le plan principal. `rating` : sa cotation. */
  variant: { fileName: string; text: string; demo?: boolean; prep?: TrackPrep; rating?: TrackRating } | null;
  timing: Timing;
  checkpoints: Checkpoint[];
  tooFar: number;
  planB: PlanB;
  rating: Rating;
  details: Details;
  checklist: Item[];
  pack: Line[];
  /** Absents des sorties enregistrées avant leur ajout. */
  huts: KeptHut[];
  /** Absentes des sorties enregistrées avant leur ajout. */
  nights: string[];
  /** Heure de départ de chaque jour (vide : non notée). */
  dayStarts: string[];
  /** Ce que le parcours guidé ajoute. `null` : sortie jamais ouverte dans le parcours. */
  prep: Prep | null;
};

type Node = Record<string, unknown>;
const node = (value: unknown): Node => (value && typeof value === "object" ? (value as Node) : {});
const isText = (value: unknown): value is string => typeof value === "string";
const text = (value: unknown, max: number) => (isText(value) ? value.slice(0, max) : "");
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));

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

function readDone(value: unknown): Done | null {
  const { on, note, report } = node(value);
  const found = readReport(report);
  return isDay(on) ? { on, note: text(note, NOTE_MAX), ...(found && { report: found }) } : null;
}

function readTrackRating(value: unknown, activity: ActivityId | ""): TrackRating {
  const { scale, grade, source, year } = node(value);
  return { scale: scaleOf(activity, scale), grade: text(grade, GRADE_MAX), source: text(source, SOURCE_MAX), year: text(year, YEAR_MAX) };
}

/** Les sorties enregistrées avant les référentiels s'ouvrent sans en avoir un. */
function readRating(value: unknown): Rating {
  if (!value) return EMPTY_RATING;
  const activity = ACTIVITIES.find((a) => a.id === node(value).activity)?.id ?? "";
  return { activity, ...readTrackRating(value, activity) };
}

function readVariant(value: unknown, activity: ActivityId | ""): SavedOuting["variant"] {
  const { fileName, text: content, demo, prep, rating } = node(value);
  if (!isText(fileName) || !isText(content)) return null;
  const kept = prep && typeof prep === "object" ? node(prep) : null;
  const turn = node(kept?.turn);
  return {
    fileName,
    text: content,
    ...(demo === true && { demo }),
    ...(!!rating && { rating: readTrackRating(rating, activity) }),
    ...(kept && { prep: { checkpoints: readCheckpoints(kept.checkpoints), tooFar: readCount(kept.tooFar), turn: { checkpoint: text(turn.checkpoint, 40), limit: text(turn.limit, 5) } } }),
  };
}

/** Relit une sortie venue du stockage : ce qui est abîmé est écarté, une sortie sans trace ni lieu est refusée. */
export function readSavedOuting(value: unknown): SavedOuting | null {
  const data = node(value);
  const main = node(data.main);
  const track = isText(main.fileName) && isText(main.text) ? { fileName: main.fileName, text: main.text, demo: main.demo === true } : null;
  const prep = readPrep(data.prep);
  if (data.version !== SAVED_VERSION || !isText(data.id) || !data.id || !isText(data.savedAt) || (!track && !prep?.place)) return null;
  const rating = readRating(data.rating);
  const done = readDone(data.done);
  const status = readStatus(data.status);
  const checkpoints = readCheckpoints(data.checkpoints);
  const planB = data.planB && typeof data.planB === "object" ? node(data.planB) : null;
  const outing: SavedOuting = {
    version: SAVED_VERSION,
    id: data.id,
    savedAt: data.savedAt,
    ...(isMoment(data.editedAt) && { editedAt: data.editedAt }),
    ...(isMoment(data.recordedAt) && { recordedAt: data.recordedAt }),
    title: text(data.title, TITLE_MAX) || "Sortie sans nom",
    // Faite sans jour lisible : la question est reposée à la personne.
    status: status === "faite" && !done ? "preparation" : status,
    done,
    ...(isText(data.from) && data.from && { from: data.from }),
    main: track,
    variant: readVariant(data.variant, rating.activity),
    timing: readTiming(data.timing),
    checkpoints,
    tooFar: readCount(data.tooFar),
    planB: planB ? { checkpoint: text(planB.checkpoint, 40), limit: text(planB.limit, 5), note: text(planB.note, PLAN_B_NOTE_MAX) } : EMPTY_PLAN_B,
    rating,
    // Absents des sorties enregistrées avant leur ajout : la sortie s'ouvre quand même.
    details: readDetails(data.details),
    checklist: readItems(data.checklist),
    pack: readLines(data.pack),
    huts: readHuts(data.huts),
    nights: readNights(data.nights, checkpoints),
    dayStarts: readStarts(data.dayStarts),
    prep,
  };
  // Des réponses sans prénom dans le groupe ne s'attachent à personne.
  return upgradeChecks(withGroup(outing));
}
