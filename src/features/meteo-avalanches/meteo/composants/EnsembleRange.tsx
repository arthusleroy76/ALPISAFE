"use client";

/** Écart entre les scénarios, jour par jour. Rien ne part avant le clic ; aucune probabilité n'est affichée. */
import { useEffect, useId, useRef, useState } from "react";
import { fetchEnsemble, type EnsembleAnswer } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { SNOW_MODELS, type Range } from "@/features/meteo-avalanches/meteo/logique/ensemble";
import { formatAmount, formatMoment, formatWhole, roundPoint, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { ensembleTexts as texts } from "@/shared/i18n/fr-ensemble";
import { providers } from "@/shared/providers";

type Step = "idle" | "asking" | "busy" | "failed" | "outside";
type Answer = Extract<EnsembleAnswer, { status: "ok" }>;

const gustSpan = (low: number, high: number) => `de ${formatWhole(low)} à ${formatWhole(high)} km/h`;
const amountSpan = (low: number, high: number) => `de ${formatAmount(low, "mm")} à ${formatAmount(high, "mm")}`;
/** Sans unité : la phrase la porte une fois. */
const centimetres = (value: number) => formatAmount(value, "cm").replace(" cm", "");

/** Les extrêmes d'abord : la ligne resserrée ne doit jamais passer pour l'étendue de tous les scénarios. */
function Lines({ range, title, members, span }: { range: Range; title: string; members: number; span: typeof gustSpan }) {
  return (
    <>
      <span>{title}</span>
      <span>{texts.extremes(span(range.min, range.max), members)}</span>
      {range.trimmed && <span>{texts.trimmed(range.trimmed.cut, span(range.trimmed.low, range.trimmed.high))}</span>}
    </>
  );
}

function SnowLines({ snow, day, label }: { snow: Answer["snow"]; day: string; label: string }) {
  const found = snow.days[day];
  if (!found) return <span>{snow.failed ? texts.snowFailed : texts.snowNone}</span>;
  const { range, members } = found;
  const model = SNOW_MODELS.find(({ id }) => id === found.model)!.name;
  const elevation = found.elevation === null ? null : formatWhole(Math.round(found.elevation / 10) * 10);
  return (
    <>
      <span>{range.max === 0 ? texts.noSnow(members, label) : texts.snow(label, centimetres(range.min), centimetres(range.max), members, model)}</span>
      {range.max > 0 && range.trimmed && <span>{texts.snowTrimmed(range.trimmed.cut, centimetres(range.trimmed.low), centimetres(range.trimmed.high))}</span>}
      <span>{texts.snowMesh(elevation)}</span>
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
      <h4 id={titleId} ref={heading} tabIndex={-1} className="sr-only">{texts.title}</h4>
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
                {day.gusts && <Lines range={day.gusts} title={texts.gusts} members={members} span={gustSpan} />}
                {day.precipitation && <Lines range={day.precipitation} title={texts.precipitation} members={members} span={amountSpan} />}
                {!day.gusts && !day.precipitation && <span>{texts.noDay}</span>}
                <SnowLines snow={answer.snow} day={day.key} label={day.label} />
              </li>
            ))}
          </ul>
          <p className="hint">{texts.limits} {texts.snowLimits}</p>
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
