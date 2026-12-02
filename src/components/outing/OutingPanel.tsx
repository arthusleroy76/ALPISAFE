"use client";

import type { LoadedTrack } from "@/components/map/GpxPanel";
import { addCheckpoint, roadbook } from "@/domain/outing/checkpoints";
import { parseDays } from "@/domain/outing/details";
import { withActivity } from "@/domain/outing/rating";
import { SAVED_VERSION, type SavedOuting } from "@/domain/outing/saved";
import { estimate } from "@/domain/outing/schedule";
import { fr } from "@/i18n/fr";
import { ChecklistSection } from "./ChecklistSection";
import { CheckpointsSection } from "./CheckpointsSection";
import { DetailsSection } from "./DetailsSection";
import { PackSection } from "./PackSection";
import { ExportSection } from "./ExportSection";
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
    variant: variant ? { fileName: variant.fileName, text: variant.text, demo: variant.demo, prep: variant.prep, rating: variant.rating } : null,
    timing: outing.timing,
    checkpoints: outing.checkpoints,
    tooFar: outing.tooFar,
    planB: outing.planB,
    rating: outing.rating,
    details: outing.details,
    checklist: outing.checklist,
    pack: outing.pack,
  };
}

export function OutingPanel({ track, outing, cursor, openError, onCursor, onImport, onVariant, onSwap, onOpen }: {
  track: LoadedTrack | null;
  outing: Outing;
  cursor: number | null;
  openError: string | null;
  onCursor: (index: number) => void;
  onImport: () => void;
  onVariant: (file: File) => void;
  onSwap: () => void;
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
  const { rating } = outing;
  // Sur plusieurs jours, on ignore où la personne s'arrête : aucune heure de passage, seulement des durées cumulées.
  const severalDays = parseDays(outing.details.days) !== 1;
  const clockStart = severalDays ? "" : timing.start;
  return (
    <div className="stack outing">
      {track.demo && <p className="notice notice-warn">{fr.demoNotice}</p>}
      <DetailsSection
        details={outing.details} activity={rating.activity} onChange={(details) => outing.update({ details })}
        onActivity={(activity) => outing.update((now) => ({ rating: withActivity(now.rating, activity) }))}
      />
      <ScheduleSection
        gpx={track.gpx} stats={track.stats} timing={timing} estimate={result} activity={rating.activity} severalDays={severalDays}
        onChange={(next) => outing.update({ timing: next })}
      />
      <CheckpointsSection
        samples={track.samples} rows={rows} tooFar={outing.tooFar} start={clockStart} cursor={cursor} onCursor={onCursor}
        onAdd={(index, name) => outing.update((now) => ({ checkpoints: addCheckpoint(now.checkpoints, track.samples, index, name) }))}
        onRemove={(id) => outing.update((now) => ({ checkpoints: now.checkpoints.filter((c) => c.id !== id) }))}
      />
      <TurnaroundSection rows={rows} start={clockStart} planB={outing.planB} onChange={(planB) => outing.update({ planB })} />
      <VariantSection
        main={{ gpx: track.gpx, rating, checkpoints, turn: outing.planB }} variant={outing.variant} error={outing.variantError}
        timing={{ ...timing, start: clockStart }} severalDays={severalDays} onFile={onVariant} onSwap={onSwap}
        onRating={(next) => outing.update((now) => ({ variant: now.variant && { ...now.variant, rating: next } }))}
        onRemove={() => outing.update({ variant: null, variantError: null })}
      />
      <RatingSection rating={rating} onChange={(next) => outing.update({ rating: next })} />
      <ChecklistSection
        items={outing.checklist} activity={rating.activity} days={outing.details.days}
        onChange={(checklist) => outing.update({ checklist })}
      />
      <PackSection lines={outing.pack} onChange={(pack) => outing.update({ pack })} />
      <ExportSection track={track} outing={outing} />
      <SaveSection title={outing.title} savedId={outing.savedId} onTitle={(title) => outing.update({ title })} build={() => toSave(track, outing)} onSaved={(savedId) => outing.update({ savedId })} />
      {saved}
    </div>
  );
}
