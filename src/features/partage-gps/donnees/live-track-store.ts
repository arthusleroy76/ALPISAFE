"use client";

import { useSyncExternalStore } from "react";
import { isEmptyLiveTrack, readLiveTrackState, type LiveTrackState } from "@/features/partage-gps/logique/live";

/**
 * La trace en cours d'enregistrement, gardée sur cet appareil pour survivre à un rechargement ou à une fermeture
 * de la page. Base et table à part des sorties : une trace en direct peut grossir pendant des heures, sans
 * toucher au stockage des sorties déjà préparées (`outing-store.ts`).
 */
const DATABASE = "alpisafe-trace-locale";
const STORE = "trace";
const KEY = "en-cours";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      // On attend la fin de la transaction : une écriture n'est acquise qu'à ce moment.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export type LiveTrackStorage = { status: "loading" | "ready" | "error" | "full"; track: LiveTrackState | null };

const LOADING: LiveTrackStorage = { status: "loading", track: null };
let current = LOADING;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

async function refresh() {
  try {
    const stored = await run<unknown>("readonly", (store) => store.get(KEY));
    const track = stored === undefined ? null : readLiveTrackState(stored);
    current = { status: stored !== undefined && !track && !isEmptyLiveTrack(stored) ? "error" : "ready", track };
  } catch (error) {
    console.warn("Trace en direct illisible", error);
    current = { status: "error", track: null };
  }
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Relue à chaque ouverture : un rechargement ou un autre onglet a pu la changer.
  if (listeners.size === 1) void refresh();
  return () => void listeners.delete(listener);
}

export const useLiveTrackStorage = () => useSyncExternalStore(subscribe, () => current, () => LOADING);

/** Rend `true` si la trace a bien été gardée ; `false` quand le stockage est plein ou refusé (le point reste affiché, pas enregistré). */
export async function putLiveTrack(track: LiveTrackState): Promise<boolean> {
  try {
    await run("readwrite", (store) => store.put(track, KEY));
    current = { status: "ready", track };
    notify();
    return true;
  } catch (error) {
    console.warn("Trace en direct non enregistrée", error);
    current = { status: "full", track: current.track };
    notify();
    return false;
  }
}

export async function clearLiveTrack(): Promise<void> {
  await run("readwrite", (store) => store.delete(KEY));
  current = { status: "ready", track: null };
  notify();
}

/** Autres données locales de la même base (le partage en cours) : même transaction, même clé libre. */
export async function readLocal(key: string): Promise<unknown> {
  return run<unknown>("readonly", (store) => store.get(key));
}

export async function writeLocal(key: string, value: unknown): Promise<void> {
  await run("readwrite", (store) => store.put(value, key));
}

export async function deleteLocal(key: string): Promise<void> {
  await run("readwrite", (store) => store.delete(key));
}
