import type { TrackSegment } from "@/shared/gpx/types";
import { SLOPE_WINDOW_M, trackGradient } from "./gradient";
import { buildProfile } from "./profile";

export { SLOPE_WINDOW_M };

/**
 * Pente la plus forte le long de la trace, en pour cent, montée ou descente : entre deux points d'un même
 * segment distants d'au moins `windowM`, pour ne pas prendre le bruit des altitudes pour du relief.
 * Ce n'est pas la pente du terrain autour de la trace. `null` quand rien ne permet de la calculer.
 */
export function steepestSlope(segments: TrackSegment[], windowM = SLOPE_WINDOW_M): number | null {
  let steepest: number | null = null;
  for (const gradient of trackGradient(buildProfile(segments), windowM)) {
    if (gradient === null) continue;
    const abs = Math.abs(gradient);
    if (steepest === null || abs > steepest) steepest = abs;
  }
  return steepest;
}
