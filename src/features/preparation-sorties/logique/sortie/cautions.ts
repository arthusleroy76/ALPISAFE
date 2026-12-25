import { fr } from "@/shared/i18n/fr";
import type { ParsedGpx } from "@/shared/gpx/types";
import type { TrackStats } from "@/shared/trace/stats";
import type { ActivityId } from "./rating";

/** Ce que l'horaire estimé ne compte pas pour cette trace et cette sortie : à montrer à côté de lui. */
export function scheduleCautions(gpx: ParsedGpx, stats: TrackStats, activity: ActivityId | "", severalDays: boolean): string[] {
  return [
    activity && activity !== "randonnee" && fr.schedule.otherActivity[activity],
    severalDays && fr.schedule.severalDays,
    stats.elevation === "partial" && fr.schedule.partialElevation,
    stats.segmentCount > 1 && fr.schedule.gap,
    gpx.segments.some((s) => s.source === "route") && fr.schedule.straightLines,
  ].filter((text): text is string => !!text);
}
