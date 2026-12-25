"use client";

import { useEffect, useState } from "react";
import { makeGpxWorker } from "@/shared/gpx/gpx-worker";
import { readGpxOffThread } from "@/shared/gpx/off-thread";
import type { ParsedGpx } from "@/shared/gpx/types";

/**
 * La trace jointe, lue hors du fil principal quand elle est grosse. `null` : aucune, ou pas encore lue.
 * `given` : déjà lue par la page appelante (sans réseau, le code du worker n'est pas gardé sur l'appareil).
 */
export function useTrack(text: string | null, given?: ParsedGpx | null): ParsedGpx | null {
  const [read, setRead] = useState<{ text: string; gpx: ParsedGpx } | null>(null);
  useEffect(() => {
    if (!text || given !== undefined) return;
    let cancelled = false;
    readGpxOffThread(text, makeGpxWorker).then(
      (gpx) => {
        if (!cancelled) setRead({ text, gpx });
      },
      (error) => console.warn("Trace illisible", error),
    );
    return () => {
      cancelled = true;
    };
  }, [text, given]);
  if (given !== undefined) return given;
  return read && read.text === text ? read.gpx : null;
}
