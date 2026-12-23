"use client";

import { useEffect, useState } from "react";
import { makeGpxWorker } from "@/components/map/gpx-worker";
import { readGpxOffThread } from "@/domain/gpx/off-thread";
import type { ParsedGpx } from "@/domain/gpx/types";

/** La trace jointe, lue hors du fil principal quand elle est grosse. `null` : aucune, ou pas encore lue. */
export function useTrack(text: string | null): ParsedGpx | null {
  const [read, setRead] = useState<{ text: string; gpx: ParsedGpx } | null>(null);
  useEffect(() => {
    if (!text) return;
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
  }, [text]);
  return read && read.text === text ? read.gpx : null;
}
