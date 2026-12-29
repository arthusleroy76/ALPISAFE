"use client";

import { useSyncExternalStore } from "react";
import { readFollows, type FollowEntry } from "@/features/alertes/logique/follow-entry";

/**
 * Sorties suivies : une petite liste dans le stockage local de cet appareil (clé `alpisafe.suivi.v1`), jamais envoyée.
 * Stockage indisponible (navigation privée, quota) : rien n'est noté, et rien ne plante.
 */
export const FOLLOW_KEY = "alpisafe.suivi.v1";

const EMPTY: Record<string, FollowEntry> = {};
let seen: string | null | undefined;
let current = EMPTY;
const listeners = new Set<() => void>();

function rawValue(): string | null {
  try {
    return localStorage.getItem(FOLLOW_KEY);
  } catch {
    return null;
  }
}

export function getFollows(): Record<string, FollowEntry> {
  const raw = rawValue();
  if (raw !== seen) {
    seen = raw;
    current = raw ? readFollows(raw) : EMPTY;
  }
  return current;
}

const notify = () => listeners.forEach((listener) => listener());

/** Rend faux quand le stockage refuse l'écriture. */
function write(next: Record<string, FollowEntry>): boolean {
  try {
    if (Object.keys(next).length) localStorage.setItem(FOLLOW_KEY, JSON.stringify(next));
    else localStorage.removeItem(FOLLOW_KEY);
  } catch (error) {
    console.warn("Suivi de sortie impossible à noter", error);
    return false;
  }
  notify();
  return true;
}

export const setFollow = (id: string, entry: FollowEntry) => write({ ...getFollows(), [id]: entry });

export function stopFollow(id: string): boolean {
  const rest = { ...getFollows() };
  delete rest[id];
  return write(rest);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Un autre onglet a pu changer la liste.
  const onStorage = (event: StorageEvent) => event.key === FOLLOW_KEY && notify();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const useFollows = () => useSyncExternalStore(subscribe, getFollows, () => EMPTY);
