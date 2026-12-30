"use client";

import { useEffect, useState } from "react";
import { makeGpxWorker } from "@/shared/gpx/gpx-worker";
import { readGpxOffThread } from "@/shared/gpx/off-thread";
import { dropReliefBlock } from "@/shared/gpx/relief-block";
import type { ParsedGpx } from "@/shared/gpx/types";

/**
 * La trace jointe, lue hors du fil principal quand elle est grosse. `track` à `null` sans `failed` : aucune, ou pas encore lue.
 * Seules les altitudes ont changé : la lecture précédente reste le temps de la nouvelle, pour que rien ne se démonte.
 * `given` : déjà lue par la page appelante (sans réseau, le code du worker n'est pas gardé sur l'appareil).
 */
export function useTrackRead(text: string | null, given?: ParsedGpx | null): { track: ParsedGpx | null; failed: boolean } {
  const [read, setRead] = useState<{ text: string; gpx: ParsedGpx | null } | null>(null);
  useEffect(() => {
    if (!text || given !== undefined) return;
    let cancelled = false;
    readGpxOffThread(text, makeGpxWorker).then(
      (gpx) => {
        if (!cancelled) setRead({ text, gpx });
      },
      (error) => {
        console.warn("Trace illisible", error);
        if (!cancelled) setRead({ text, gpx: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [text, given]);
  if (given !== undefined) return { track: given, failed: false };
  const done = read && text && (read.text === text || dropReliefBlock(read.text) === dropReliefBlock(text)) ? read : null;
  return { track: done?.gpx ?? null, failed: done !== null && done.gpx === null };
}

export const useTrack = (text: string | null, given?: ParsedGpx | null): ParsedGpx | null => useTrackRead(text, given).track;
