"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { dayFor } from "@/features/carnet/logique/gestes";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { fr } from "@/shared/i18n/fr";
import { frCarnet as t } from "@/shared/i18n/fr-carnet";
import { DayAsk } from "./DayAsk";
import { LazyGiveOuting } from "./LazyGiveOuting";
import type { CarnetActions } from "./useCarnet";

type Props = { outing: SavedOuting; today: string; actions: CarnetActions; past?: boolean; children?: ReactNode };

/**
 * Les gestes d'une sortie. Une date passée attend sa réponse à découvert ; les gestes rares sont derrière « Plus ».
 * `children` : ce qui reste visible à côté (les liens de la prochaine sortie, la note d'une sortie faite).
 */
export function OutingActions({ outing, today, actions, past = false, children }: Props) {
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [doomed, setDoomed] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useId();
  const warning = useId();
  const { title, status } = outing;
  const words = fr.saved.status;

  const did = () => {
    const day = dayFor(outing, today);
    if (day) void actions.done(outing, day);
    else setAsking(true);
  };
  /** Ce qui avait le clavier disparaît : il revient sur « Plus ». */
  const back = (change: () => void) => {
    flushSync(change);
    toggle.current?.focus();
  };

  return (
    <>
      <div className="carnet-actions">
        {children}
        <button ref={toggle} type="button" className="button button-quiet button-petit" aria-expanded={open} aria-controls={panel} aria-label={t.moreFor(title)}
          onClick={() => { setOpen(!open); setDoomed(false); setAsking(false); }}>{t.more}</button>
      </div>
      {/* Après « Plus », qui se range à côté du nom : le clavier suit l'ordre de l'écran. */}
      {past && (
        <div className="carnet-actions carnet-answers">
          <button type="button" className="button" data-tone="valide" onClick={did} aria-label={t.answer(words.faite, title)}>{words.faite}</button>
          <button type="button" className="button" data-tone="moyen" onClick={() => void actions.postpone(outing)} aria-label={t.answer(words.reportee, title)}>{words.reportee}</button>
          <button type="button" className="button" data-tone="danger" onClick={() => void actions.cancel(outing)} aria-label={t.answer(words.annulee, title)}>{words.annulee}</button>
        </div>
      )}
      {asking && <DayAsk title={title} today={today} onDay={(day) => void actions.done(outing, day)} onCancel={() => back(() => setAsking(false))} />}
      <div id={panel} className="carnet-rare" hidden={!open || asking}>
        {doomed ? (
          <>
            <p id={warning} className="carnet-warning">{t.removeWarning}</p>
            <button type="button" className="button button-primary" data-tone="danger" aria-describedby={warning} onClick={() => void actions.remove(outing)} aria-label={t.answer(t.confirmRemove, title)}>{t.confirmRemove}</button>
            {/* Le clavier attend sur la réponse qui ne supprime rien. */}
            <button type="button" className="button button-quiet" data-tone="danger" autoFocus aria-describedby={warning} onClick={() => back(() => setDoomed(false))}>{t.keep}</button>
          </>
        ) : (
          <>
            {status === "faite" ? (
              <button type="button" className="button button-quiet" data-tone="moyen" onClick={() => void actions.notDone(outing)} aria-label={t.answer(t.notDone, title)}>{t.notDone}</button>
            ) : (
              !past && <button type="button" className="button button-quiet" data-tone="valide" onClick={did} aria-label={t.answer(t.didIt, title)}>{t.didIt}</button>
            )}
            <button type="button" className="button button-quiet" data-tone="valide" onClick={() => void actions.again(outing)} aria-label={t.answer(t.again, title)}>{t.again}</button>
            <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setDoomed(true)} aria-label={t.answer(t.remove, title)}>{t.remove}</button>
          </>
        )}
      </div>
      {open && !asking && !doomed && <LazyGiveOuting outing={outing} />}
    </>
  );
}
