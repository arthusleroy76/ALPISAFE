import type { ParsedGpx } from "@/shared/gpx/types";
import { buildProfile } from "@/shared/trace/profile";
import { checkpointsFromFile, type Checkpoint } from "./checkpoints";
import type { PlanB } from "./turnaround";

/** Ce qui a été préparé sur une trace : ses points de passage et son point de demi-tour. */
export type TrackPrep = { checkpoints: Checkpoint[]; tooFar: number; turn: { checkpoint: string; limit: string } };

type Current = { checkpoints: Checkpoint[]; tooFar: number; planB: PlanB };

/**
 * La variante devient le plan principal. Chaque trace retrouve ce qui avait été préparé pour elle ; à défaut,
 * les repères de son fichier. La note du plan B vaut pour la sortie et reste.
 */
export function swapPlans(current: Current, stored: TrackPrep | null | undefined, newMain: ParsedGpx): { next: Current; kept: TrackPrep } {
  const samples = buildProfile(newMain.segments);
  const prep: TrackPrep = stored
    ? { ...stored, checkpoints: stored.checkpoints.filter((c) => c.index < samples.length) }
    : { ...checkpointsFromFile(samples, newMain.waypoints), turn: { checkpoint: "", limit: "" } };
  const { checkpoint, limit, note } = current.planB;
  return {
    next: { checkpoints: prep.checkpoints, tooFar: prep.tooFar, planB: { ...prep.turn, note } },
    kept: { checkpoints: current.checkpoints, tooFar: current.tooFar, turn: { checkpoint, limit } },
  };
}
