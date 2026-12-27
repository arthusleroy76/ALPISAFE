import { useEffect, useState } from "react";
import { findCoverage, mayBeItalyOrAran } from "@/features/meteo-avalanches/avalanches/donnees/italy-aran-at";
import { coverageOf, type Coverage } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

/**
 * La source proposée pour un point. Loin de l'Italie et du Val d'Aran, l'esquisse répond tout de suite. Près d'eux,
 * rien n'est proposé tant que leurs micro-régions ne sont pas lues, ni si elles ne chargent pas (`search`) : une
 * esquisse seule désignerait parfois la France ou la Suisse pour un point italien.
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
  return { coverage: search ? null : (answer?.coverage ?? coverageOf(point)), search };
}
