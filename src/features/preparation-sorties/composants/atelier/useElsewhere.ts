"use client";

import { useEffect, useState } from "react";
import { findContour } from "@/features/preparation-sorties/donnees/elsewhere-contour";
import { elsewhere, nearBorder, type Contour } from "@/features/preparation-sorties/logique/sortie/elsewhere";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

/**
 * Les liens d'un point ; `null` sans point. Tant que les limites chargent, ou si elles échouent, seuls les sites
 * valables partout sont là. `retry` les redemande après un échec.
 */
export function useElsewhere(point: Point | null) {
  const [attempt, setAttempt] = useState(0);
  const [read, setRead] = useState<{ request: string; contour: Contour | null } | null>(null);
  const lat = point?.lat;
  const lng = point?.lng;
  const request = `${lat},${lng},${attempt}`;
  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    let current = true;
    void findContour({ lat, lng }).then((contour) => {
      if (current) setRead({ request: `${lat},${lng},${attempt}`, contour });
    });
    return () => {
      current = false;
    };
  }, [lat, lng, attempt]);
  if (!point) return null;
  const contour = read?.request === request ? read.contour : undefined;
  const status = contour === undefined ? "loading" as const : contour ? "ready" as const : "failed" as const;
  return {
    status,
    groups: elsewhere(point, contour ?? null),
    nearBorder: nearBorder(contour ?? null),
    retry: () => setAttempt((count) => count + 1),
  };
}
