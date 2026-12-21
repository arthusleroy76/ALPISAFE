"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { LoadedTrack } from "@/components/map/GpxPanel";
import { addCheckpoint, roadbook } from "@/domain/outing/checkpoints";
import { parseDays } from "@/domain/outing/details";
import { withActivity } from "@/domain/outing/rating";
import { nextStep, previousStep, STEP_PARAM, stepGaps, STEPS, type StepId } from "@/domain/outing/steps";
import { SAVED_VERSION, type SavedOuting } from "@/domain/outing/saved";
import { estimate } from "@/domain/outing/schedule";
import { fr } from "@/i18n/fr";
import { AccountHint, AccountOutingsList, AccountOutingsProvider, KeepInAccountButton } from "./AccountOutings";
import { BriefingSection } from "./BriefingSection";
import { ChecklistSection } from "./ChecklistSection";
import { CheckpointsSection } from "./CheckpointsSection";
import { DetailsSection } from "./DetailsSection";
import { PartySection } from "./PartySection";
import { PackSection } from "./PackSection";
import { ExportSection } from "./ExportSection";
import { RatingSection } from "./RatingSection";
import { SavedOutings } from "./SavedOutings";
import { SaveSection } from "./SaveSection";
import { ScheduleSection } from "./ScheduleSection";
import { StepBar } from "./StepBar";
import { SynthesisSection, useSynthesis, type SynthesisSources } from "./SynthesisSection";
import type { AspectsUnderTrack } from "@/lib/track-aspects";
import { TurnaroundSection } from "./TurnaroundSection";
import { useGlaciers } from "./useGlaciers";
import type { Outing } from "./useOuting";
import { removeHut } from "@/domain/outing/huts";
import { setStart, toggleNight } from "@/domain/outing/stages";
import { HutsSection } from "./HutsSection";
import { StagesSection } from "./StagesSection";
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
    huts: outing.huts,
    nights: outing.nights,
    dayStarts: outing.dayStarts,
  };
}

export function OutingPanel({ track, outing, cursor, openError, onCursor, onImport, onVariant, onSwap, onOpen, conditions, synthesisSources = null }: {
  track: LoadedTrack | null;
  outing: Outing;
  cursor: number | null;
  openError: string | null;
  onCursor: (index: number) => void;
  onImport: () => void;
  onVariant: (file: File) => void;
  onSwap: () => void;
  onOpen: (saved: SavedOuting) => void;
  /** La météo et le bulletin, montrés dans l'étape Conditions ; absents quand la météo n'est pas branchée. */
  conditions?: ReactNode;
  /** Les demandes déjà faites ailleurs (météo, bulletins, webcams) : la synthèse les rassemble, sans en lancer d'autres. */
  synthesisSources?: SynthesisSources | null;
}) {
  const { step } = outing;
  // Seulement à l'étape Fiche : ailleurs, rien n'est demandé.
  const { glaciers, loading: glaciersLoading } = useGlaciers(step === "fiche" && track ? track.gpx : null);
  const [aspectsFound, setAspectsFound] = useState<{ gpx: LoadedTrack["gpx"]; result: AspectsUnderTrack } | null>(null);
  // Un résultat ne vaut que pour la trace pour laquelle il a été calculé.
  const aspects = track && aspectsFound?.gpx === track.gpx ? aspectsFound.result : null;
  const synthesis = useSynthesis(track, outing, synthesisSources, aspects);
  const goTo = (next: StepId) => outing.update({ step: next });
  // L'étape s'écrit dans l'adresse, avec l'onglet : on la retrouve après un rechargement.
  useEffect(() => {
    if (!track) return;
    const url = new URL(location.href);
    if (url.searchParams.get(STEP_PARAM) === step) return;
    url.searchParams.set(STEP_PARAM, step);
    history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, [step, track]);
  const saved = (
    <>
      {openError && <p role="alert" className="notice notice-warn">{openError}</p>}
      <AccountHint />
      <SavedOutings
        onOpen={onOpen}
        onDeleted={(id) => outing.update((now) => (now.savedId === id ? { savedId: null } : {}))}
        accountAction={(item) => <KeepInAccountButton outing={item} />}
      />
      <AccountOutingsList onOpen={onOpen} />
    </>
  );
  if (!track) {
    return (
      <AccountOutingsProvider>
        <div className="stack">
          <p>{fr.outing.empty}</p>
          <button type="button" className="button button-primary" onClick={onImport}>Aller à l’import</button>
          {saved}
        </div>
      </AccountOutingsProvider>
    );
  }
  const { timing, checkpoints } = outing;
  const result = estimate(track.gpx.segments, timing);
  const rows = roadbook(track.gpx.segments, checkpoints, result.status === "ok" ? result.schedule : null);
  const { rating } = outing;
  // Sur plusieurs jours, on ignore où la personne s'arrête : aucune heure de passage, seulement des durées cumulées.
  const days = parseDays(outing.details.days) ?? 1;
  const severalDays = days !== 1;
  const clockStart = severalDays ? "" : timing.start;
  const gaps = stepGaps(outing);
  const here = gaps[step];
  const before = previousStep(step);
  const after = nextStep(step);
  const label = (id: StepId) => STEPS.find((item) => item.id === id)!.label;
  return (
    <AccountOutingsProvider>
      <div className="stack outing">
        {track.demo && <p className="notice notice-warn">{fr.demoNotice}</p>}
        {synthesis && (
          <SynthesisSection track={track} synthesis={synthesis} sources={synthesisSources} onAspects={(result) => setAspectsFound({ gpx: track.gpx, result })} />
        )}
        <StepBar step={step} gaps={gaps} onStep={goTo} />
        {here.length > 0 && (
          <div className="step-gaps" data-testid="step-gaps">
            <h2>{fr.steps.gapsTitle}</h2>
            <ul>{here.map((gap) => <li key={gap}>{gap}</li>)}</ul>
            <p className="hint">{fr.steps.gapsNote}</p>
          </div>
        )}
        {here.length === 0 && step !== "conditions" && step !== "fiche" && <p className="hint" data-testid="step-gaps">{fr.steps.nothingToAsk}</p>}
        {step === "objectif" && (
          <>
            <DetailsSection
              details={outing.details} activity={rating.activity} onChange={(details) => outing.update({ details })}
              onActivity={(activity) => outing.update((now) => ({ rating: withActivity(now.rating, activity) }))}
            />
            <RatingSection rating={rating} origin={track.gpx.origin} onChange={(next) => outing.update({ rating: next })} />
          </>
        )}
        {step === "conditions" && (
          <section aria-labelledby="conditions-title" className="stack">
            <h2 id="conditions-title">Conditions</h2>
            <p>{fr.steps.conditions}</p>
            {conditions}
          </section>
        )}
        {step === "itineraire" && (
          <>
            <ScheduleSection
              gpx={track.gpx} stats={track.stats} timing={timing} estimate={result} activity={rating.activity} severalDays={severalDays}
              onChange={(next) => outing.update({ timing: next })}
            />
            <CheckpointsSection
              samples={track.samples} rows={rows} tooFar={outing.tooFar} start={clockStart} cursor={cursor} onCursor={onCursor}
              onAdd={(index, name) => outing.update((now) => ({ checkpoints: addCheckpoint(now.checkpoints, track.samples, index, name) }))}
              onRemove={(id) => outing.update((now) => ({ checkpoints: now.checkpoints.filter((c) => c.id !== id), nights: now.nights.filter((night) => night !== id) }))}
            />
            <HutsSection huts={outing.huts} onRemove={(id) => outing.update((now) => ({ huts: removeHut(now.huts, id) }))} />
            {days > 1 && (
              <StagesSection
                rows={rows} days={days} nights={outing.nights} starts={outing.dayStarts}
                onStart={(dayIndex, value) => outing.update((now) => ({ dayStarts: setStart(now.dayStarts, dayIndex, value) }))}
                onToggle={(id) => outing.update((now) => ({ nights: toggleNight(now.nights, id, days) }))}
              />
            )}
            <TurnaroundSection rows={rows} start={clockStart} planB={outing.planB} onChange={(planB) => outing.update({ planB })} />
            <VariantSection
              main={{ gpx: track.gpx, rating, checkpoints, turn: outing.planB }} variant={outing.variant} error={outing.variantError}
              timing={{ ...timing, start: clockStart }} severalDays={severalDays} onFile={onVariant} onSwap={onSwap}
              onRating={(next) => outing.update((now) => ({ variant: now.variant && { ...now.variant, rating: next } }))}
              onRemove={() => outing.update({ variant: null, variantError: null })}
            />
          </>
        )}
        {step === "equipe" && (
          <>
            <PartySection details={outing.details} onChange={(details) => outing.update({ details })} />
            <ChecklistSection
              items={outing.checklist} activity={rating.activity} days={outing.details.days}
              onChange={(checklist) => outing.update({ checklist })}
            />
            <PackSection lines={outing.pack} onChange={(pack) => outing.update({ pack })} />
          </>
        )}
        {step === "fiche" && (
          <>
            <BriefingSection track={track} outing={outing} glaciers={glaciers} loading={glaciersLoading} />
            <ExportSection track={track} outing={outing} glaciers={glaciers} synthesis={synthesis} />
            <SaveSection title={outing.title} savedId={outing.savedId} onTitle={(title) => outing.update({ title })} build={() => toSave(track, outing)} onSaved={(savedId) => outing.update({ savedId })} />
            {saved}
          </>
        )}
        <div className="step-nav">
          {before ? <button type="button" className="button" onClick={() => goTo(before)}>{fr.steps.previous(label(before))}</button> : <span />}
          {after && <button type="button" className="button button-primary" onClick={() => goTo(after)}>{fr.steps.next(label(after))}</button>}
        </div>
      </div>
    </AccountOutingsProvider>
  );
}
