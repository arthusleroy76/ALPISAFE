import { useEffect, useState } from "react";
import { findCoverage, mayBeItalyOrAran } from "@/features/meteo-avalanches/avalanches/donnees/italy-aran-at";
import { coverageOf, type Coverage } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

/**
 * La source proposée pour un point. L'esquisse répond tout de suite ; près de l'Italie ou du Val d'Aran, leurs
 * micro-régions sont ensuite lues et passent devant. `search` : la lecture est en cours ou a échoué.
 */
export function useCoverage(point: Point | null): { coverage: Coverage | null; search: "pending" | "failed" | null } {
  const [found, setFound] = useState<{ key: string; coverage: Coverage | null; failed: boolean } | null>(null);
  const lat = point?.lat;
  const lng = point?.lng;
  const key = point ? `${lat},${lng}` : "";

  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    let current = true;
    const done = (coverage: Coverage | null, failed: boolean) => { if (current) setFound({ key: `${lat},${lng}`, coverage, failed }); };
    findCoverage({ lat, lng }).then((coverage) => done(coverage, false), () => done(null, true));
    return () => { current = false; };
  }, [lat, lng]);

  if (!point) return { coverage: null, search: null };
  const answer = found?.key === key ? found : null;
  const search = answer ? (answer.failed ? "failed" : null) : mayBeItalyOrAran(point) ? "pending" : null;
  return { coverage: answer?.coverage ?? coverageOf(point), search };
}
