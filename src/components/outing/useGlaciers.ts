"use client";

import { useEffect, useState } from "react";
import { parseGlacierData, trackTouchesSwissGlacierArea, type GlacierData } from "@/domain/climat/glacier-changes";
import type { ParsedGpx } from "@/domain/gpx/types";

/** Date du jour sur l'appareil. */
export const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** Les contours GLAMOS, lus une seule fois, et seulement si la trace entre dans le rectangle suisse des glaciers : rien n'est demandé sinon. */
export function useGlaciers(gpx: ParsedGpx | null): { glaciers: GlacierData | null; loading: boolean } {
  const [glaciers, setGlaciers] = useState<GlacierData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!gpx || !trackTouchesSwissGlacierArea(gpx)) return;
    let cancelled = false;
    void (async () => {
      try {
        const [oldGlaciers, newGlaciers, fronts] = await Promise.all([
          fetch("/data/climat/suisse-1973.geojson").then((response) => response.json()),
          fetch("/data/climat/suisse-2023.geojson").then((response) => response.json()),
          fetch("/data/climat/suisse-fronts.json").then((response) => response.json()),
        ]);
        if (!cancelled) setGlaciers(parseGlacierData(oldGlaciers, newGlaciers, fronts));
      } catch {
        // Les contours restent absents : la fiche et le Briefing le disent eux-mêmes, sans rien inventer.
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [gpx]);
  const loading = !!gpx && trackTouchesSwissGlacierArea(gpx) && !glaciers && !failed;
  return { glaciers, loading };
}
