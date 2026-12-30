"use client";

/** La décision finale, à côté de ce qu'il reste à vérifier. Quatre choix de même poids, aucun recommandé. */
import Link from "next/link";
import { useState } from "react";
import { flushSync } from "react-dom";
import { useParcours } from "@/features/preparation-sorties/composants/parcours/PrepContext";
import { focusShown } from "@/features/preparation-sorties/composants/parcours/Reasons";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { cancelOuting, changedSinceDecision, chosenOf, decide, decisionPatch, postpone, type Choice } from "@/features/preparation-sorties/logique/parcours/decision-finale";
import { ADAPT_STEPS, CHANGE_MAX } from "@/features/preparation-sorties/logique/parcours/decision-lue";
import { isDay, PREP_STEPS, prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { frSecours } from "@/shared/i18n/fr-secours";
import { Fusion } from "@/ui/composants/Fusion";
import "@/features/preparation-sorties/composants/secours/rescue.css";

const t = frSecours.decision;
const CHOICES: readonly Choice[] = ["maintenue", "a-adapter", "reportee", "annulee"];
const labelOf = (id: string) => PREP_STEPS.find((step) => step.id === id)!.label;

export function DecisionBlock() {
  const { outing, id, update, now } = useParcours();
  const [asking, setAsking] = useState(false);
  const [date, setDate] = useState("");
  const [moved, setMoved] = useState(false);
  if (!outing) return null;
  const chosen = chosenOf(outing);
  const decision = outing.prep?.decision;
  const today = localDay(new Date(now));

  const choose = (choice: Choice) => {
    setMoved(false);
    setAsking(choice === "reportee");
    if (choice === "reportee") return;
    if (choice === "annulee") {
      flushSync(() => update(cancelOuting));
      // Le bloc disparaît : le bandeau prend le relais.
      focusShown(".prep-status");
    } else update((current) => decide(current, choice, Date.now()));
  };
  const leave = (to: string) => {
    flushSync(() => {
      update((current) => postpone(current, to));
      setAsking(false);
      setDate("");
      setMoved(!!to);
    });
    focusShown(".prep-status, [data-choice=reportee]");
  };

  return (
    <section className="prep-part prep-decision" aria-labelledby="prep-decision">
      <h2 id="prep-decision">{t.title}</h2>
      <div className="stack">
        <p>{t.yours}</p>
        <div className="prep-choices" role="group" aria-label={t.group}>
          <Fusion />
          {CHOICES.map((choice) => (
            <button key={choice} type="button" className="button" data-choice={choice} aria-pressed={chosen === choice} onClick={() => choose(choice)}>{t.choices[choice]}</button>
          ))}
        </div>
        {asking && (
          <div className="prep-postpone">
            <div className="field prep-short"><label>{t.newDate}<input autoFocus type="date" min={today} value={date} onChange={(event) => setDate(event.target.value)} /></label></div>
            <button type="button" className="button" data-tone="moyen" disabled={!isDay(date) || date < today} onClick={() => leave(date)}>{t.postponeTo}</button>
            <button type="button" className="button" data-tone="moyen" onClick={() => leave("")}>{t.noDate}</button>
            <button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => {
              flushSync(() => setAsking(false));
              focusShown("[data-choice=reportee]");
            }}>{t.drop}</button>
          </div>
        )}
        <p role="status" className="hint">{moved ? t.moved : ""}</p>
        {decision?.choice && (
          <>
            <p className="hint">{t.on(longDate(localDay(new Date(decision.at))))}</p>
            {changedSinceDecision(outing) && <p className="notice notice-warn">{t.stale}</p>}
          </>
        )}
        {decision && decision.choice !== "a-adapter" && decision.change.trim() && (
          <div className="stack">
            <p className="prep-line-text">{t.kept(decision.change)}</p>
            <p><button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => update((current) => decisionPatch(current, { change: "" }))}>{t.erase}</button></p>
          </div>
        )}
        {decision?.choice === "a-adapter" && (
          <div className="stack">
            <div className="field">
              <label>{t.change}<textarea rows={3} maxLength={CHANGE_MAX} value={decision.change} onChange={(event) => update((current) => decisionPatch(current, { change: event.target.value }))} /></label>
            </div>
            <div className="field prep-short">
              <label>
                {t.step}
                <select value={decision.step ?? ""} onChange={(event) => update((current) => decisionPatch(current, { step: ADAPT_STEPS.find((step) => step === event.target.value) ?? null }))}>
                  <option value="">{t.noStep}</option>
                  {ADAPT_STEPS.map((step) => <option key={step} value={step}>{labelOf(step)}</option>)}
                </select>
              </label>
            </div>
            {decision.step && <p className="prep-links"><Link className="link-action" href={prepHref(decision.step, id)}>{t.goTo(labelOf(decision.step))}</Link></p>}
          </div>
        )}
      </div>
    </section>
  );
}
