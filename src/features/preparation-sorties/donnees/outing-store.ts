"use client";

import { useSyncExternalStore } from "react";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

/**
 * Sorties gardées dans ce navigateur, quand la personne le demande ou au fil du parcours « Préparer » (IndexedDB : un
 * fichier GPX peut dépasser ce que le stockage local accepte). Rien n'est envoyé ailleurs.
 */
const DATABASE = "alpisafe";
const STORE = "sorties";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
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

/** Les versions lues ou écrites ici : les seules qui peuvent servir de base à une fusion. */
const local = new WeakSet<SavedOuting>();
export const readFromDevice = (outing: SavedOuting) => local.has(outing);

function readLocal(value: unknown): SavedOuting | null {
  const outing = readSavedOuting(value);
  if (outing) local.add(outing);
  return outing;
}

export type SavedList = { status: "loading" | "ready" | "error"; outings: SavedOuting[] };

const LOADING: SavedList = { status: "loading", outings: [] };
let current = LOADING;
const listeners = new Set<() => void>();

async function refresh() {
  try {
    const stored = await run<unknown[]>("readonly", (store) => store.getAll());
    const outings = stored.map(readLocal).filter((o): o is SavedOuting => o !== null);
    current = { status: "ready", outings: outings.sort((a, b) => b.savedAt.localeCompare(a.savedAt)) };
  } catch (error) {
    console.warn("Sorties enregistrées illisibles", error);
    current = { status: "error", outings: [] };
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // La liste est relue à chaque ouverture et à chaque retour sur la page : un autre onglet a pu la changer.
  if (listeners.size === 1) {
    void refresh();
    document.addEventListener("visibilitychange", onVisible);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) document.removeEventListener("visibilitychange", onVisible);
  };
}

const onVisible = () => void (document.visibilityState === "visible" && refresh());

export const useSavedOutings = () => useSyncExternalStore(subscribe, () => current, () => LOADING);

/** Au moins une sortie gardée ici : une seule lecture, sans s'abonner à la liste. */
export const hasSavedOutings = async () => (await run<number>("readonly", (store) => store.count())) > 0;

/**
 * Lit, fusionne et écrit dans la même transaction, et rend ce qui a été écrit. `base` : la version que cet écran a lue
 * ou écrite en dernier, `null` s'il n'en a pas. Rend `null`, sans rien écrire, quand une sortie déjà gardée n'existe plus.
 */
export async function writeOuting(mine: SavedOuting, base: SavedOuting | null): Promise<SavedOuting | null> {
  const database = await open();
  let written: SavedOuting | null = null;
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, "readwrite");
      const store = transaction.objectStore(STORE);
      const request = store.get(mine.id);
      let failure: unknown;
      request.onsuccess = () => {
        if (base && request.result === undefined) return;
        try {
          const now = new Date().toISOString();
          const stored = base && readSavedOuting(request.result);
          written = base && stored ? mergeOutings(base, mine, stored, now) : { ...mine, savedAt: now };
          store.put(written);
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(failure ?? transaction.error);
    });
  } finally {
    database.close();
  }
  if (written) local.add(written);
  await refresh();
  return written;
}

/** `randomUUID` n'existe que sur une page sécurisée (https ou localhost). */
export const newOutingId = () => globalThis.crypto?.randomUUID?.() ?? `sortie-${Date.now()}-${Math.round(Math.random() * 1e9)}`;

export async function getOuting(id: string): Promise<SavedOuting | null> {
  return readLocal(await run<unknown>("readonly", (store) => store.get(id)));
}

export async function deleteOuting(id: string) {
  await run("readwrite", (store) => store.delete(id));
  await refresh();
}
