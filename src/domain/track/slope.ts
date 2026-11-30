import type { TrackSegment } from "../gpx/types";
import { buildProfile } from "./profile";

export const SLOPE_WINDOW_M = 100;

/**
 * Pente la plus forte le long de la trace, en pour cent, montée ou descente : entre deux points d'un même
 * segment distants d'au moins `windowM`, pour ne pas prendre le bruit des altitudes pour du relief.
 * Ce n'est pas la pente du terrain autour de la trace. `null` quand rien ne permet de la calculer.
 */
export function steepestSlope(segments: TrackSegment[], windowM = SLOPE_WINDOW_M): number | null {
  let steepest: number | null = null;
  for (const segment of segments) {
    const samples = buildProfile([segment]).filter((sample) => sample.ele !== null);
    let ahead = 0;
    for (const from of samples) {
      while (ahead < samples.length && samples[ahead].d - from.d < windowM) ahead += 1;
      const to = samples[ahead];
      if (!to) break;
      const slope = (Math.abs((to.ele as number) - (from.ele as number)) / (to.d - from.d)) * 100;
      if (steepest === null || slope > steepest) steepest = slope;
    }
  }
  return steepest;
}
