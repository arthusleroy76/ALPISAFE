"use client";

/**
 * Le carnet d'observations, gardé dans ce navigateur seulement (IndexedDB : les photos dépassent ce que le
 * stockage local accepte). Base à part des sorties. Rien n'est envoyé ailleurs.
 */
import { CARNET_WITNESS } from "@/features/communaute/logique/entree";
import { daysAgo } from "@/features/communaute/logique/fraicheur";
import { ASPECTS, emptyInput, MODES, roundAltitude, roundInput, roundSpot, roundTime, type Observation, type ObservationInput, type Spot } from "@/features/communaute/logique/observation";

const DATABASE = "alpisafe-carnet";
const OBSERVATIONS = "observations";
const DRAFT = "brouillon";
const DRAFT_KEY = "courant";

export const SCREENS = 5;
export type Timing = "now" | "earlier" | "other";
export type Draft = { screen: number; startedAt: string; timing: Timing | null; input: ObservationInput; reliefM: number | null; photos: Blob[] };

const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const spot = (value: unknown) => record(value) && Number.isFinite(value.lat) && Number.isFinite(value.lng);
const shaped = (value: Record<string, unknown>) =>
  record(value.signs) && record(value.avalanche) && record(value.snow) && typeof value.note === "string" &&
  [value.windSlab, value.wet, value.difficulties].every(Array.isArray);

export function readObservation(stored: unknown): Observation | null {
  if (!record(stored) || !shaped(stored)) return null;
  const complete =
    typeof stored.id === "string" && typeof stored.observedAt === "string" && !Number.isNaN(Date.parse(stored.observedAt)) &&
    MODES.includes(stored.mode as never) && ASPECTS.includes(stored.aspect as never) &&
    spot(stored.point) && Number.isFinite(stored.altitudeM) && Array.isArray(stored.photos);
  return complete ? (stored as Observation) : null;
}

/** Le brouillon est arrondi comme une observation : la valeur précise n'est jamais écrite. */
export const toDraft = (draft: Draft): Draft => ({
  ...draft,
  startedAt: roundTime(draft.startedAt),
  input: roundInput(draft.input),
  reliefM: draft.reliefM === null ? null : roundAltitude(draft.reliefM),
});

export function readDraft(stored: unknown): Draft | null {
  if (!record(stored) || !record(stored.input) || !shaped(stored.input) || !Array.isArray(stored.photos) || typeof stored.startedAt !== "string") return null;
  const screen = stored.screen as number;
  if (!Number.isInteger(screen) || screen < 0 || screen >= SCREENS) return null;
  return { ...(stored as Draft), input: { ...emptyInput(), ...(stored.input as ObservationInput) } };
}

/** Repris un autre jour, « maintenant » et « plus tôt aujourd'hui » ne veulent plus rien dire : la date s'affiche. */
export function resumeDraft(draft: Draft, now: number): Draft {
  const { observedAt } = draft.input;
  const stale = draft.timing !== "other" && draft.timing !== null && observedAt !== null && daysAgo(observedAt, now) !== 0;
  return stale ? { ...draft, timing: "other" } : draft;
}

/** Le brouillon a déjà un lieu, et ce n'est pas le point reçu : rien ne s'applique sans le demander. */
export const startedElsewhere = ({ input }: Draft, point: Spot) => input.point !== null && (input.point.lat !== point.lat || input.point.lng !== point.lng);

export function pointFromHash(hash: string): Spot | null {
  const match = /^#(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(hash);
  if (!match) return null;
  const [lat, lng] = [Number(match[1]), Number(match[2])];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? roundSpot({ lat, lng }) : null;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(OBSERVATIONS, { keyPath: "id" });
      request.result.createObjectStore(DRAFT);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(name: string, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(name, mode);
      const request = work(transaction.objectStore(name));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

function mark(count: number) {
  try {
    window.localStorage.setItem(CARNET_WITNESS, String(count));
  } catch {
    /* stockage local refusé : les rappels ne s'afficheront pas ailleurs, le carnet reste lisible sur sa page */
  }
}

/** La plus récente en premier. Remet le témoin d'accord avec la base. */
export async function listObservations(): Promise<Observation[]> {
  const stored = await run<unknown[]>(OBSERVATIONS, "readonly", (store) => store.getAll());
  const list = stored.map(readObservation).filter((observation) => observation !== null);
  mark(list.length);
  return list.sort((a, b) => b.observedAt.localeCompare(a.observedAt));
}

export async function keepObservation(observation: Observation) {
  await run(OBSERVATIONS, "readwrite", (store) => store.put(observation));
  await listObservations();
}

export async function deleteObservation(id: string) {
  await run(OBSERVATIONS, "readwrite", (store) => store.delete(id));
  await listObservations();
}

export const loadDraft = async () => readDraft(await run<unknown>(DRAFT, "readonly", (store) => store.get(DRAFT_KEY)));
export const saveDraft = async (draft: Draft) => void (await run(DRAFT, "readwrite", (store) => store.put(toDraft(draft), DRAFT_KEY)));
export const clearDraft = async () => void (await run(DRAFT, "readwrite", (store) => store.delete(DRAFT_KEY)));
