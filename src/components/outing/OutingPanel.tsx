"use client";

import type { LoadedTrack } from "@/components/map/GpxPanel";
import { roadbook, type Checkpoint } from "@/domain/outing/checkpoints";
import { estimate, type Timing } from "@/domain/outing/schedule";
import { fr } from "@/i18n/fr";
import { CheckpointsSection } from "./CheckpointsSection";
import { ScheduleSection } from "./ScheduleSection";

export function OutingPanel({ track, timing, checkpoints, tooFar, cursor, onTiming, onCursor, onAddCheckpoint, onRemoveCheckpoint, onImport }: {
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
    </div>
  );
}
