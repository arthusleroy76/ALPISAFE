"use client";

import { useEffect, useState } from "react";
import { makeGpxWorker } from "@/shared/gpx/gpx-worker";
import { readGpxOffThread } from "@/shared/gpx/off-thread";
import type { ParsedGpx } from "@/shared/gpx/types";

/** La trace jointe, lue hors du fil principal quand elle est grosse. `track` à `null` sans `failed` : aucune, ou pas encore lue. */
export function useTrackRead(text: string | null): { track: ParsedGpx | null; failed: boolean } {
  const [read, setRead] = useState<{ text: string; gpx: ParsedGpx | null } | null>(null);
  useEffect(() => {
    if (!text) return;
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
  }, [text]);
  const done = read && read.text === text ? read : null;
  return { track: done?.gpx ?? null, failed: done !== null && done.gpx === null };
}

export const useTrack = (text: string | null): ParsedGpx | null => useTrackRead(text).track;
