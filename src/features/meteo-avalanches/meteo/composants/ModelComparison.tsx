"use client";

/** Comparaison de quatre modèles, pour le jour déjà choisi dans la prévision. Rien ne part avant le clic. */
import { useRef, useState } from "react";
import { COMPARE_MODELS, COMPARE_VALUES, type CompareValueId } from "@/features/meteo-avalanches/meteo/logique/compare";
import { formatAmount, formatHour, formatMoment, formatWhole, type Day, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { fetchComparison, type ComparisonAnswer } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { fr } from "@/shared/i18n/fr";

type Step = "idle" | "asking" | "busy" | "failed";
type Answer = Extract<ComparisonAnswer, { status: "ok" }>;

function formatValue(valueId: CompareValueId, raw: number | null): string {
  if (valueId === "precipitation") return formatAmount(raw, "mm");
  if (valueId === "snowfall") return formatAmount(raw, "cm");
  if (raw === null) return formatWhole(raw);
  return `${formatWhole(raw)} ${valueId === "temperature_2m" ? "°C" : "km/h"}`;
}

/** `compact` : avant le clic, le bouton seul ; le titre et l'avertissement arrivent avec les résultats. */
export function ModelComparison({ point, day, timezone, compact = false }: { point: Point; day: Day; timezone: string; compact?: boolean }) {
  const [step, setStep] = useState<Step>("idle");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [valueId, setValueId] = useState<CompareValueId>(COMPARE_VALUES[0].id);
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef(0);
  const texts = fr.weather.compare;

  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchComparison(point);
    if (request !== latest.current) return;
    if (result.status === "ok") setAnswer(result);
    setStep(result.status === "ok" ? "idle" : result.status);
  };

  const moment = (time: number) => formatMoment(time, timezone);
  const valueLabel = texts.values[valueId];
  const byTime = answer ? new Map(answer.comparison.times.map((time, index) => [time, index])) : null;

  return (
    <section className="stack" aria-label={texts.title} data-testid="model-comparison">
      {(!compact || answer) && (
        <>
          <h3>{texts.title}</h3>
          <p className="notice notice-warn">{texts.note}</p>
        </>
      )}
      {!answer && <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{texts.button}</button>}
      {(step === "busy" || step === "failed") && <p role="alert" className="notice notice-warn">{texts[step]}</p>}
      <p role="status" className="hint">{step === "asking" ? texts.asking : ""}</p>
      {answer && byTime && (
        <>
          <div className="field">
            <label>
              {texts.valueLabel}
              <select value={valueId} onChange={(event) => setValueId(event.target.value as CompareValueId)}>
                {COMPARE_VALUES.map((value) => <option key={value.id} value={value.id}>{texts.values[value.id]}</option>)}
              </select>
            </label>
          </div>
          <table className="forecast compare">
            <caption>Comparaison heure par heure, {valueLabel}, {day.label}</caption>
            <thead>
              <tr>
                <th scope="col">Heure</th>
                {COMPARE_MODELS.map((model) => (
                  <th key={model.id} scope="col">
                    {model.name}
                    <small>{model.producer}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {day.hours.map((hour) => {
                const index = byTime.get(hour.time);
                return (
                  <tr key={hour.time}>
                    <th scope="row">{formatHour(hour.time, timezone)}</th>
                    {COMPARE_MODELS.map((model) => {
                      const raw = index === undefined ? null : (answer.comparison.series[model.id][valueId]?.[index] ?? null);
                      return <td key={model.id}>{formatValue(valueId, raw)}</td>;
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <ul className="forecast-models">
            {COMPARE_MODELS.map((model) => {
              const run = answer.runs[model.id];
              const last = answer.comparison.lastTime[model.id];
              return (
                <li key={model.id}>
                  <strong>{model.name}</strong>
                  <span>{model.producer}</span>
                  <span>{model.mesh}</span>
                  <span>Dernier calcul : {run ? `${moment(run.initialised)}, publié le ${moment(run.available)}` : texts.unknownRun}</span>
                  <span>{last === null ? texts.none : texts.until(moment(last))}</span>
                  {model.notes && <span>{model.notes}</span>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
