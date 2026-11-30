import type { ParsedGpx } from "../gpx/types";
import { formatDistance, formatElevation } from "../track/format";
import { computeStats } from "../track/stats";
import { estimate, formatDuration, passageTime, type Timing } from "./schedule";

export type ComparisonRow = { label: string; main: string; variant: string };

/** Les deux itinéraires côte à côte, avec les mêmes réglages. Ce qui manque est dit, jamais comblé. */
export function compareRoutes(main: ParsedGpx, variant: ParsedGpx, timing: Timing): ComparisonRow[] {
  const sides = [main, variant].map((gpx) => {
    const stats = computeStats(gpx.segments);
    const result = estimate(gpx.segments, timing);
    const minutes = result.status === "ok" ? result.schedule.totalMinutes : null;
    const arrival = minutes === null ? null : passageTime(timing.start, minutes);
    const climb = (value: number | null) => (value === null ? "Inconnue" : formatElevation(value));
    return {
      Distance: formatDistance(stats.distanceM),
      Montée: climb(stats.ascentM),
      Descente: climb(stats.descentM),
      "Point haut": stats.maxEleM === null ? "Inconnu" : formatElevation(stats.maxEleM),
      "Durée estimée": minutes === null ? "Non estimée" : formatDuration(minutes),
      "Arrivée estimée": arrival ? `${arrival.clock}${arrival.nextDays > 0 ? " (jour suivant)" : ""}` : null,
    };
  });
  return (Object.keys(sides[0]) as Array<keyof (typeof sides)[number]>)
    .filter((label) => sides.some((side) => side[label] !== null))
    .map((label) => ({ label, main: sides[0][label] ?? "Non estimée", variant: sides[1][label] ?? "Non estimée" }));
}
