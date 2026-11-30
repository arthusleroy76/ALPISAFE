"use client";

import type { LoadedTrack } from "@/components/map/GpxPanel";
import { roadbook, type Checkpoint } from "@/domain/outing/checkpoints";
import { estimate, type Timing } from "@/domain/outing/schedule";
import type { PlanB } from "@/domain/outing/turnaround";
import { fr } from "@/i18n/fr";
import { CheckpointsSection } from "./CheckpointsSection";
import { ScheduleSection } from "./ScheduleSection";
import { TurnaroundSection } from "./TurnaroundSection";
import { VariantSection, type LoadedVariant } from "./VariantSection";

export function OutingPanel({ track, timing, checkpoints, tooFar, cursor, onTiming, onCursor, onAddCheckpoint, onRemoveCheckpoint, onImport, variant, variantError, onVariant, onRemoveVariant, planB, onPlanB }: {
  track: LoadedTrack | null;
  timing: Timing;
  checkpoints: Checkpoint[];
  /** Repères du fichier trop éloignés de la trace pour avoir une heure de passage. */
  tooFar: number;
  cursor: number | null;
  onTiming: (timing: Timing) => void;
  onCursor: (index: number) => void;
  onAddCheckpoint: (index: number, name: string) => void;
  onRemoveCheckpoint: (id: string) => void;
  variant: LoadedVariant | null;
  variantError: string | null;
  onVariant: (file: File) => void;
  onRemoveVariant: () => void;
  planB: PlanB;
  onPlanB: (planB: PlanB) => void;
  onImport: () => void;
}) {
  if (!track) {
    return (
      <div className="stack">
        <p>{fr.outing.empty}</p>
        <button type="button" className="button button-primary" onClick={onImport}>Aller à l’import</button>
      </div>
    );
  }
  const result = estimate(track.gpx.segments, timing);
  const rows = roadbook(track.gpx.segments, checkpoints, result.status === "ok" ? result.schedule : null);
  return (
    <div className="stack">
      {track.demo && <p className="notice notice-warn">{fr.demoNotice}</p>}
      <ScheduleSection gpx={track.gpx} stats={track.stats} timing={timing} estimate={result} onChange={onTiming} />
      <CheckpointsSection samples={track.samples} rows={rows} tooFar={tooFar} start={timing.start} cursor={cursor} onCursor={onCursor} onAdd={onAddCheckpoint} onRemove={onRemoveCheckpoint} />
      <TurnaroundSection rows={rows} start={timing.start} planB={planB} onChange={onPlanB} />
      <VariantSection main={track.gpx} variant={variant} error={variantError} timing={timing} onFile={onVariant} onRemove={onRemoveVariant} />
    </div>
  );
}
