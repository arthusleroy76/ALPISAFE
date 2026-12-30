"use client";

import { useState } from "react";
import { useStoredValue } from "@/shared/stockage/browser-store";

/** Une liste gardée sur l'appareil. `failed` : la dernière écriture n'a pas été enregistrée par le navigateur. */
export function useKept<T>(key: string, parse: (raw: string | null) => T) {
  const [value, setValue] = useStoredValue(key, parse);
  const [failed, setFailed] = useState(false);
  const keep = (next: T) => {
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
