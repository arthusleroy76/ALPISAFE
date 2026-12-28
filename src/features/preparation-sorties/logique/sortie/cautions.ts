import { trackOrderNotice } from "@/features/itineraires/logique/warning";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import type { ParsedGpx } from "@/shared/gpx/types";
import type { TrackStats } from "@/shared/trace/stats";
import type { ActivityId } from "./rating";

/** Ce que l'horaire estimé ne compte pas pour cette trace et cette sortie : à montrer à côté de lui. */
export function scheduleCautions(gpx: ParsedGpx, stats: TrackStats, activity: ActivityId | "", severalDays: boolean): string[] {
  // En tête : sans le sens ou l'ordre du tracé, la montée et les heures qui suivent peuvent être fausses.
  return [
    trackOrderNotice(gpx.origin?.source, gpx.origin?.unordered),
    activity && activity !== "randonnee" && frAtelier.schedule.otherActivity[activity],
    severalDays && frAtelier.schedule.severalDays,
    stats.elevation === "partial" && frAtelier.schedule.partialElevation,
    stats.segmentCount > 1 && frAtelier.schedule.gap,
    gpx.segments.some((s) => s.source === "route") && frAtelier.schedule.straightLines,
  ].filter((text): text is string => !!text);
}
