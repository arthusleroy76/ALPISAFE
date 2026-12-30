"use client";

import { useState } from "react";
import { losesEntries } from "@/features/refuges/logique/avis";
import { useStoredValue } from "@/shared/stockage/browser-store";

/** Garde à part une valeur qu'on ne sait pas relire en entier, sans écraser une mise de côté précédente. */
function setAside(key: string, raw: string) {
  const spare = `${key}:secours`;
  const taken = window.localStorage.getItem(spare);
  window.localStorage.setItem(taken === null || taken === raw ? spare : `${spare}:${Date.now()}`, raw);
}

/** Une liste gardée sur l'appareil. `failed` : la dernière écriture n'a pas été enregistrée par le navigateur. */
export function useKept<T>(key: string, parse: (raw: string | null) => T[]) {
  const [value, setValue] = useStoredValue(key, parse);
  const [failed, setFailed] = useState(false);
  const keep = (next: T[]) => {
    // Liste rendue telle quelle : ajout refusé, rien à écrire ni à annoncer comme enregistré.
    if (next === value) return false;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      /* stockage refusé : la mémoire de la page prend le relais */
    }
    if (raw !== null && losesEntries(raw, parse)) {
      try {
        setAside(key, raw);
      } catch {
        setFailed(true);
        return false;
      }
    }
    setValue(next);
    let written = false;
    try {
      written = window.localStorage.getItem(key) === JSON.stringify(next);
    } catch {
      /* stockage refusé */
    }
    setFailed(!written);
    return written;
  };
  return [value, keep, failed] as const;
}
