"use client";

import type { LoadedTrack } from "@/components/map/GpxPanel";
import { addCheckpoint, roadbook } from "@/domain/outing/checkpoints";
import { SAVED_VERSION, type SavedOuting } from "@/domain/outing/saved";
import { estimate } from "@/domain/outing/schedule";
import { fr } from "@/i18n/fr";
import { CheckpointsSection } from "./CheckpointsSection";
import { RatingSection } from "./RatingSection";
import { SavedOutings } from "./SavedOutings";
import { SaveSection } from "./SaveSection";
import { ScheduleSection } from "./ScheduleSection";
import { TurnaroundSection } from "./TurnaroundSection";
import type { Outing } from "./useOuting";
import { VariantSection } from "./VariantSection";

/** `randomUUID` n'existe que sur une page sécurisée (https ou localhost). */
const newId = () => globalThis.crypto?.randomUUID?.() ?? `sortie-${Date.now()}-${Math.round(Math.random() * 1e9)}`;

function toSave(track: LoadedTrack, outing: Outing): SavedOuting {
  const { variant } = outing;
  return {
    version: SAVED_VERSION,
    id: outing.savedId ?? newId(),
    savedAt: new Date().toISOString(),
    title: outing.title.trim() || track.gpx.name,
    main: { fileName: track.fileName, text: track.text, demo: track.demo },
    variant: variant ? { fileName: variant.fileName, text: variant.text } : null,
    timing: outing.timing,
    checkpoints: outing.checkpoints,
    tooFar: outing.tooFar,
    planB: outing.planB,
    rating: outing.rating,
  };
}

export function OutingPanel({ track, outing, cursor, openError, onCursor, onImport, onVariant, onOpen }: {
  track: LoadedTrack | null;
  outing: Outing;
  cursor: number | null;
  openError: string | null;
  onCursor: (index: number) => void;
  onImport: () => void;
  onVariant: (file: File) => void;
  onOpen: (saved: SavedOuting) => void;
}) {
  const saved = (
    <>
      {openError && <p role="alert" className="notice notice-warn">{openError}</p>}
      <SavedOutings onOpen={onOpen} onDeleted={(id) => outing.update((now) => (now.savedId === id ? { savedId: null } : {}))} />
    </>
  );
  if (!track) {
    return (
      <div className="stack">
        <p>{fr.outing.empty}</p>
        <button type="button" className="button button-primary" onClick={onImport}>Aller à l’import</button>
        {saved}
      </div>
    );
  }
  const { timing, checkpoints } = outing;
  const result = estimate(track.gpx.segments, timing);
  const rows = roadbook(track.gpx.segments, checkpoints, result.status === "ok" ? result.schedule : null);
  return (
    <div className="stack outing">
      {track.demo && <p className="notice notice-warn">{fr.demoNotice}</p>}
      <ScheduleSection gpx={track.gpx} stats={track.stats} timing={timing} estimate={result} onChange={(next) => outing.update({ timing: next })} />
      <CheckpointsSection
        samples={track.samples} rows={rows} tooFar={outing.tooFar} start={timing.start} cursor={cursor} onCursor={onCursor}
        onAdd={(index, name) => outing.update((now) => ({ checkpoints: addCheckpoint(now.checkpoints, track.samples, index, name) }))}
        onRemove={(id) => outing.update((now) => ({ checkpoints: now.checkpoints.filter((c) => c.id !== id) }))}
      />
      <TurnaroundSection rows={rows} start={timing.start} planB={outing.planB} onChange={(planB) => outing.update({ planB })} />
      <VariantSection main={track.gpx} variant={outing.variant} error={outing.variantError} timing={timing} onFile={onVariant} onRemove={() => outing.update({ variant: null, variantError: null })} />
      <RatingSection rating={outing.rating} onChange={(rating) => outing.update({ rating })} />
      <SaveSection title={outing.title} savedId={outing.savedId} onTitle={(title) => outing.update({ title })} build={() => toSave(track, outing)} onSaved={(savedId) => outing.update({ savedId })} />
      {saved}
    </div>
  );
}
