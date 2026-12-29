"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import { removePoint, withPlanB } from "@/features/preparation-sorties/logique/parcours/decisions";
import { addCheckpoint, roadbook } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { withActivity } from "@/features/preparation-sorties/logique/sortie/rating";
import { nextStep, previousStep, STEP_PARAM, stepGaps, STEPS, type StepId } from "@/features/preparation-sorties/logique/sortie/steps";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { estimate } from "@/features/preparation-sorties/logique/sortie/schedule";
import { outingDays } from "@/features/preparation-sorties/logique/sortie/soleil";
import { DaylightSection } from "./DaylightSection";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { AccountHint, AccountOutingsList, AccountOutingsProvider, KeepInAccountButton } from "@/features/comptes/composants/AccountOutings";
import { BriefingSection } from "./BriefingSection";
import { ChecklistSection } from "./ChecklistSection";
import { trackKey } from "@/features/preparation-sorties/logique/parcours/terrain";
import { keepHolders } from "@/features/preparation-sorties/logique/sortie/checklist";
import { CheckpointsSection } from "./CheckpointsSection";
import { DetailsSection } from "./DetailsSection";
import { ElsewhereSection } from "./ElsewhereSection";
import { ReminderSection } from "./ReminderSection";
import { PartySection } from "./PartySection";
import { PackSection } from "./PackSection";
import { ExportSection } from "./ExportSection";
import { RatingSection } from "./RatingSection";
import { SavedOutings } from "./SavedOutings";
import { SaveSection } from "./SaveSection";
import { ScheduleSection } from "./ScheduleSection";
import { StepBar } from "./StepBar";
import { SynthesisSection, useSynthesis, type SynthesisSources } from "@/features/preparation-sorties/composants/relecture/SynthesisSection";
import type { SynthesisNearby } from "@/features/preparation-sorties/composants/relecture/SynthesisRubrics";
import type { AspectsUnderTrack } from "@/features/preparation-sorties/donnees/track-aspects";
import { TurnaroundSection } from "./TurnaroundSection";
import { useGlaciers } from "@/features/climat-glaciers/useGlaciers";
import type { Outing } from "./useOuting";
import { removeHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { setStart, toggleNight } from "@/features/preparation-sorties/logique/sortie/stages";
import { HutsSection } from "./HutsSection";
import { StagesSection } from "./StagesSection";
import { VariantSection } from "./VariantSection";

export function OutingPanel({ track, outing, cursor, openError, onCursor, onImport, onVariant, onSwap, onOpen, conditions, synthesisSources = null, nearby }: {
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
  /** Recherches d'accès, de routes et de zones de la carte, reprises dans la synthèse. */
  nearby: SynthesisNearby;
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
          <p>{frAtelier.outing.empty}</p>
          <button type="button" className="button button-primary" data-tone="normal" onClick={onImport}>Aller à l’import</button>
          {saved}
        </div>
      </AccountOutingsProvider>
    );
  }
  const { timing, checkpoints } = outing;
  const result = estimate(track.gpx.segments, timing, outing.rating.activity);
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
        {track.demo && <p className="notice notice-warn">{frAtelier.demoNotice}</p>}
        <StepBar step={step} gaps={gaps} onStep={goTo} />
        {synthesis && (
          <SynthesisSection track={track} synthesis={synthesis} sources={synthesisSources} outing={outing} nearby={nearby} onAspects={(result) => setAspectsFound({ gpx: track.gpx, result })} />
        )}
        {here.length > 0 && (
          <div className="step-gaps" data-testid="step-gaps">
            <h2>{frAtelier.steps.gapsTitle}</h2>
            <ul>{here.map((gap) => <li key={gap}>{gap}</li>)}</ul>
            <p className="hint">{frAtelier.steps.gapsNote}</p>
          </div>
        )}
        {here.length === 0 && step !== "conditions" && step !== "fiche" && <p className="hint" data-testid="step-gaps">{frAtelier.steps.nothingToAsk}</p>}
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
            <p>{frAtelier.steps.conditions}</p>
            {conditions}
            <ElsewhereSection gpx={track.gpx} />
          </section>
        )}
        {step === "itineraire" && (
          <>
            <ScheduleSection
              gpx={track.gpx} stats={track.stats} timing={timing} estimate={result} activity={rating.activity} severalDays={severalDays}
              onChange={(next) => outing.update({ timing: next })}
            />
            <DaylightSection
              date={outing.details.date}
              days={outingDays({ samples: track.samples, rows, days, nights: outing.nights, starts: outing.dayStarts, start: clockStart, schedule: result.status === "ok" ? result.schedule : null })}
            />
            <CheckpointsSection
              samples={track.samples} rows={rows} tooFar={outing.tooFar} start={clockStart} cursor={cursor} onCursor={onCursor}
              onAdd={(index, name) => outing.update((now) => ({ checkpoints: addCheckpoint(now.checkpoints, track.samples, index, name) }))}
              onRemove={(id) => outing.update((now) => {
                const { checkpoints, nights, planB, prep } = removePoint({ ...now, main: track }, id);
                return { checkpoints, nights, planB, prep };
              })}
            />
            <TurnaroundSection rows={rows} start={clockStart} planB={outing.planB} onChange={(next) => outing.update((now) => {
                const { planB, prep } = withPlanB({ ...now, main: track }, next, rows);
                return { planB, prep };
              })} />
            <HutsSection huts={outing.huts} onRemove={(id) => outing.update((now) => ({ huts: removeHut(now.huts, id) }))} />
            {days > 1 && (
              <StagesSection
                rows={rows} days={days} nights={outing.nights} starts={outing.dayStarts}
                onStart={(dayIndex, value) => outing.update((now) => ({ dayStarts: setStart(now.dayStarts, dayIndex, value) }))}
                onToggle={(id) => outing.update((now) => ({ nights: toggleNight(now.nights, id, days) }))}
              />
            )}
            <VariantSection
              main={{ gpx: track.gpx, rating, checkpoints, turn: outing.planB }} variant={outing.variant} error={outing.variantError}
              timing={{ ...timing, start: clockStart }} severalDays={severalDays} onFile={onVariant} onSwap={onSwap}
              onRating={(next) => outing.update((now) => ({ variant: now.variant && { ...now.variant, rating: next } }))}
              onRemove={() => outing.update({ variant: null, variantError: null })}
            />
          </>
        )}
        {step === "equipe" && (
          <div className="step-columns">
            <div className="stack">
              <PartySection details={outing.details} onChange={(details) => outing.update({ details, checklist: keepHolders(outing.checklist, details.participants) })} />
              <ReminderSection
                items={outing.checklist} activity={rating.activity} date={outing.details.date}
                outingKey={outing.savedId ?? trackKey(track.text)} draftKey={trackKey(track.text)}
                onChange={(checklist) => outing.update({ checklist })}
              />
              <ChecklistSection
                items={outing.checklist} activity={rating.activity} days={outing.details.days}
                onChange={(checklist) => outing.update({ checklist })}
              />
            </div>
            <div className="stack">
              <PackSection lines={outing.pack} onChange={(pack) => outing.update({ pack })} />
            </div>
          </div>
        )}
        {step === "fiche" && (
          <div className="step-columns">
            <div className="stack">
              <BriefingSection track={track} outing={outing} glaciers={glaciers} loading={glaciersLoading} />
            </div>
            <div className="stack">
              <ExportSection track={track} outing={outing} glaciers={glaciers} synthesis={synthesis} />
              <SaveSection track={track} outing={outing} />
              {saved}
            </div>
          </div>
        )}
        <div className="step-nav">
          {before ? <button type="button" className="button" onClick={() => goTo(before)}>{frAtelier.steps.previous(label(before))}</button> : <span />}
          {after && <button type="button" className="button button-primary" data-tone="normal" onClick={() => goTo(after)}>{frAtelier.steps.next(label(after))}</button>}
        </div>
      </div>
    </AccountOutingsProvider>
  );
}
