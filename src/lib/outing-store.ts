"use client";

import { useSyncExternalStore } from "react";
import { readSavedOuting, type SavedOuting } from "@/domain/outing/saved";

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

export type SavedList = { status: "loading" | "ready" | "error"; outings: SavedOuting[] };

const LOADING: SavedList = { status: "loading", outings: [] };
let current = LOADING;
const listeners = new Set<() => void>();

async function refresh() {
  try {
    const stored = await run<unknown[]>("readonly", (store) => store.getAll());
    const outings = stored.map(readSavedOuting).filter((o): o is SavedOuting => o !== null);
    current = { status: "ready", outings: outings.sort((a, b) => b.savedAt.localeCompare(a.savedAt)) };
  } catch (error) {
    console.warn("Sorties enregistrées illisibles", error);
    current = { status: "error", outings: [] };
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // La liste est relue à chaque ouverture : un autre onglet a pu la changer.
  if (listeners.size === 1) void refresh();
  return () => void listeners.delete(listener);
}

export const useSavedOutings = () => useSyncExternalStore(subscribe, () => current, () => LOADING);

export async function putOuting(outing: SavedOuting) {
  await run("readwrite", (store) => store.put(outing));
  await refresh();
}

/** Supprimées depuis le chargement de la page : un enregistrement automatique ne doit pas les faire revenir. */
const deleted = new Set<string>();
export const wasDeleted = (id: string) => deleted.has(id);

export async function getOuting(id: string): Promise<SavedOuting | null> {
  return readSavedOuting(await run<unknown>("readonly", (store) => store.get(id)));
}

export async function deleteOuting(id: string) {
  await run("readwrite", (store) => store.delete(id));
  deleted.add(id);
  await refresh();
}
