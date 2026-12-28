"use client";

import { useEffect, useState } from "react";
import { findContour } from "@/features/preparation-sorties/donnees/elsewhere-contour";
import { elsewhere, type ElsewhereGroup } from "@/features/preparation-sorties/logique/sortie/elsewhere";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

/** Les liens d'un point. `null` tant que les contours chargent ; `failed` : seuls les sites valables partout restent. */
export function useElsewhere(point: Point | null): { groups: ElsewhereGroup[]; failed: boolean } | null {
  const [found, setFound] = useState<{ key: string; groups: ElsewhereGroup[]; failed: boolean } | null>(null);
  const lat = point?.lat;
  const lng = point?.lng;
  const key = lat === undefined || lng === undefined ? null : `${lat},${lng}`;
  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    let current = true;
    void findContour({ lat, lng }).then((contour) => {
      if (current) setFound({ key: `${lat},${lng}`, groups: elsewhere({ lat, lng }, contour), failed: contour === null });
    });
    return () => {
      current = false;
    };
  }, [lat, lng]);
  return found && found.key === key ? found : null;
}
