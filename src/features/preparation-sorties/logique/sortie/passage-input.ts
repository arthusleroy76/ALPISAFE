import type { TrackSegment } from "@/shared/gpx/types";
import type { PassageInput, PassageRow } from "@/features/meteo-avalanches/meteo/logique/passage";
import { roadbook, type Checkpoint } from "./checkpoints";
import { parseDays, type Details } from "./details";
import { estimate, type Timing } from "./schedule";

/** Jour, heure de départ et minutes écoulées à chaque point de passage, tels que la sortie les porte aujourd'hui. */
export function passageOf(
  segments: TrackSegment[],
  outing: { timing: Timing; checkpoints: Checkpoint[]; details: Details },
): { input: PassageInput; rows: PassageRow[] } {
  const result = estimate(segments, outing.timing);
  const rows = roadbook(segments, outing.checkpoints, result.status === "ok" ? result.schedule : null);
  return {
    input: { date: outing.details.date, start: outing.timing.start, severalDays: parseDays(outing.details.days) !== 1 },
    rows: rows.map((row) => ({ name: row.name, minutes: row.minutes })),
  };
}
