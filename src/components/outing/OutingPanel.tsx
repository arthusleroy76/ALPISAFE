"use client";

import type { LoadedTrack } from "@/components/map/GpxPanel";
import { estimate, type Timing } from "@/domain/outing/schedule";
import { fr } from "@/i18n/fr";
import { ScheduleSection } from "./ScheduleSection";

export function OutingPanel({ track, timing, onTiming, onImport }: {
  track: LoadedTrack | null;
  timing: Timing;
  onTiming: (timing: Timing) => void;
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
  return (
    <div className="stack">
      {track.demo && <p className="notice notice-warn">{fr.demoNotice}</p>}
      <ScheduleSection gpx={track.gpx} stats={track.stats} timing={timing} estimate={result} onChange={onTiming} />
    </div>
  );
}
