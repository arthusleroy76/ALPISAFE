"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { dayFor } from "@/features/carnet/logique/gestes";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCarnet as t } from "@/shared/i18n/fr-carnet";
import { DayAsk } from "./DayAsk";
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
  const { title, status } = outing;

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
        {past && (
          <>
            <button type="button" className="button" onClick={did} aria-label={t.answer(t.done, title)}>{t.done}</button>
            <button type="button" className="button" onClick={() => void actions.postpone(outing)} aria-label={t.answer(t.postponed, title)}>{t.postponed}</button>
            <button type="button" className="button" onClick={() => void actions.cancel(outing)} aria-label={t.answer(t.cancelled, title)}>{t.cancelled}</button>
          </>
        )}
        <button ref={toggle} type="button" className="button button-quiet carnet-more" aria-expanded={open} aria-controls={panel} aria-label={t.moreFor(title)}
          onClick={() => { setOpen(!open); setDoomed(false); setAsking(false); }}>{t.more}</button>
      </div>
      {asking && <DayAsk title={title} today={today} onDay={(day) => void actions.done(outing, day)} onCancel={() => back(() => setAsking(false))} />}
      <div id={panel} className="carnet-rare" hidden={!open}>
        {doomed ? (
          <>
            <button type="button" className="button" autoFocus onClick={() => void actions.remove(outing)} aria-label={t.answer(t.confirmRemove, title)}>{t.confirmRemove}</button>
            <button type="button" className="button button-quiet" onClick={() => back(() => setDoomed(false))}>{t.keep}</button>
          </>
        ) : (
          <>
            {status === "faite" ? (
              <button type="button" className="button button-quiet" onClick={() => void actions.notDone(outing)}>{t.notDone}</button>
            ) : (
              !past && <button type="button" className="button button-quiet" onClick={did}>{t.didIt}</button>
            )}
            <button type="button" className="button button-quiet" onClick={() => void actions.again(outing)}>{t.again}</button>
            <button type="button" className="button button-quiet" onClick={() => setDoomed(true)} aria-label={t.answer(t.remove, title)}>{t.remove}</button>
          </>
        )}
      </div>
    </>
  );
}
