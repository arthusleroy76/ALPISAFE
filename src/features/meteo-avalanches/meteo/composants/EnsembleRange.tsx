"use client";

/** Écart entre les scénarios d'ICON-EU, jour par jour. Rien ne part avant le clic ; aucune probabilité n'est affichée. */
import { useEffect, useId, useRef, useState } from "react";
import { fetchEnsemble, type EnsembleAnswer } from "@/features/meteo-avalanches/meteo/donnees/weather";
import type { Range } from "@/features/meteo-avalanches/meteo/logique/ensemble";
import { formatAmount, formatMoment, formatWhole, roundPoint, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { ensembleTexts as texts } from "@/shared/i18n/fr-ensemble";
import { providers } from "@/shared/providers";

type Step = "idle" | "asking" | "busy" | "failed" | "outside";
type Answer = Extract<EnsembleAnswer, { status: "ok" }>;

const gustSpan = (low: number, high: number) => `de ${formatWhole(low)} à ${formatWhole(high)} km/h`;
const gustPair = (low: number, high: number) => `${formatWhole(low)} et ${formatWhole(high)} km/h`;
const amountSpan = (low: number, high: number) => `de ${formatAmount(low, "mm")} à ${formatAmount(high, "mm")}`;
const amountPair = (low: number, high: number) => `${formatAmount(low, "mm")} et ${formatAmount(high, "mm")}`;

function Lines({ range, title, pair, span }: { range: Range; title: string; pair: typeof gustPair; span: typeof gustSpan }) {
  return (
    <>
      <span>{title}</span>
      <span>{texts.spread(pair(range.low, range.high), span(range.min, range.max))}</span>
    </>
  );
}

export function EnsembleRange({ point }: { point: Point }) {
  const [step, setStep] = useState<Step>("idle");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const latest = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  // Après la demande, le lecteur d'écran et le clavier arrivent sur le résultat, pas sur un bouton disparu.
  useEffect(() => {
    if (answer || step === "failed" || step === "busy" || step === "outside") heading.current?.focus();
  }, [answer, step]);
  if (!providers.ensemble.enabled) return null;

  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchEnsemble(point);
    if (request !== latest.current) return;
    if (result.status === "ok") setAnswer(result);
    setStep(result.status === "ok" ? "idle" : result.status);
  };

  const { lat, lng } = roundPoint(point);
  const moment = (time: number) => formatMoment(time, answer!.ensemble.timezone);
  const members = answer?.ensemble.members ?? 0;

  return (
    <section className="stack" aria-labelledby={titleId} data-testid="ensemble-range">
      <h4 id={titleId} ref={heading} tabIndex={-1}>{texts.title}</h4>
      {!answer && (
        <>
          <p className="hint">{texts.sent(lat, lng)}</p>
          <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{texts.button}</button>
        </>
      )}
      {(step === "busy" || step === "failed" || step === "outside") && <p role="alert" className="notice notice-warn">{texts[step]}</p>}
      <p role="status" className="hint">{step === "asking" ? texts.asking : ""}</p>
      {answer && (
        <>
          <p className="notice notice-warn">{texts.warning}</p>
          <ul className="forecast-models">
            {answer.ensemble.days.map((day) => (
              <li key={day.key}>
                <strong>{day.label}</strong>
                {day.gusts && <Lines range={day.gusts} title={texts.gusts(gustSpan(day.gusts.low, day.gusts.high), members)} pair={gustPair} span={gustSpan} />}
                {day.precipitation && <Lines range={day.precipitation} title={texts.precipitation(amountSpan(day.precipitation.low, day.precipitation.high), members)} pair={amountPair} span={amountSpan} />}
                {!day.gusts && !day.precipitation && <span>{texts.noDay}</span>}
              </li>
            ))}
          </ul>
          <p className="hint">{texts.method}</p>
          <p className="hint">{texts.model}. {texts.run(answer.run ? moment(answer.run.initialised) : texts.unknownRun)}. {texts.asked(moment(answer.askedAt / 1000))}.</p>
          <p className="hint">
            <a href="https://open-meteo.com/" rel="noopener">Weather data by Open-Meteo.com</a>, <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>.
          </p>
        </>
      )}
    </section>
  );
}
