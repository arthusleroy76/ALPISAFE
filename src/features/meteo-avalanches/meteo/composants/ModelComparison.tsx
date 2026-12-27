"use client";

/** Comparaison de modèles (quatre par défaut, ou ceux à maille fine), pour le jour déjà choisi dans la prévision. Rien ne part avant le clic. */
import { useRef, useState } from "react";
import { cellState, COMPARE_VALUES, GROUP_MODELS, type CompareGroup, type CompareValueId, type ModelKey } from "@/features/meteo-avalanches/meteo/logique/compare";
import { formatAmount, formatHour, formatMoment, formatWhole, type Day, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { fetchComparison, type ComparisonAnswer } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { cumulSpread, hourlySpread, SPREAD_THRESHOLDS } from "@/features/meteo-avalanches/meteo/logique/levels";
import { fr } from "@/shared/i18n/fr";
import { ensembleTexts } from "@/shared/i18n/fr-ensemble";

type Step = "idle" | "asking" | "busy" | "failed";
type Answer = Extract<ComparisonAnswer<ModelKey>, { status: "ok" }>;

function formatValue(valueId: CompareValueId, raw: number | null): string {
  if (valueId === "precipitation") return formatAmount(raw, "mm");
  if (valueId === "snowfall") return formatAmount(raw, "cm");
  if (raw === null) return formatWhole(raw);
  return `${formatWhole(raw)} ${valueId === "temperature_2m" ? "°C" : "km/h"}`;
}

/** `compact` : avant le clic, le bouton seul ; le titre et l'avertissement arrivent avec les résultats. */
export function ModelComparison({ point, day, timezone, compact = false }: { point: Point; day: Day; timezone: string; compact?: boolean }) {
  const [step, setStep] = useState<Step>("idle");
  const [group, setGroup] = useState<CompareGroup>("main");
  /** Une réponse par groupe : revenir à un groupe déjà demandé ne renvoie rien. */
  const [answers, setAnswers] = useState<Partial<Record<CompareGroup, Answer>>>({});
  const [valueId, setValueId] = useState<CompareValueId>(COMPARE_VALUES[0].id);
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef(0);
  const texts = fr.weather.compare;
  const answer = answers[group] ?? null;
  const models = GROUP_MODELS[group];
  const fine = group === "fine";

  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchComparison<ModelKey>(point, { group });
    if (request !== latest.current) return;
    if (result.status === "ok") setAnswers((known) => ({ ...known, [group]: result }));
    setStep(result.status === "ok" ? "idle" : result.status);
  };

  const moment = (time: number) => formatMoment(time, timezone);
  const valueLabel = texts.values[valueId];
  const choose = (next: CompareGroup) => {
    latest.current += 1;
    setStep("idle");
    setGroup(next);
  };

  const cell = (model: ModelKey, time: number) => {
    const found = cellState(answer!.comparison, model, valueId, time);
    if (found.state === "value") return formatValue(valueId, found.value);
    if (fine) return ensembleTexts.cells[found.state];
    return formatValue(valueId, null);
  };
  const span = (low: number, high: number) => `de ${formatValue(valueId, low)} à ${formatValue(valueId, high)}`;

  /** Ce que l'écart permet de dire pour le jour affiché, sur les seules heures et les seuls modèles qui ont une valeur. */
  const spreadNotes = (): string[] => {
    const ids = models.map((model) => model.id);
    const times = day.hours.map((hour) => hour.time);
    const hours = times.length;
    if (valueId === "precipitation" || valueId === "snowfall") {
      const total = cumulSpread(answer!.comparison, ids, valueId, times);
      if (!total) return [ensembleTexts.partial(0, hours)];
      const label = ensembleTexts.totalLabel[valueId];
      return [total.hours === hours
        ? ensembleTexts.total(label, span(total.low, total.high), total.models, hours)
        : ensembleTexts.commonTotal(label, total.hours, hours, total.models, span(total.low, total.high))];
    }
    const { compared, fewest, most, widest } = hourlySpread(answer!.comparison, ids, valueId, times);
    const complete = compared === hours;
    const notes = complete ? [] : [ensembleTexts.partial(compared, hours)];
    // Sur une journée couverte en partie, rien ne permet de dire que l'écart est faible.
    if (widest && (complete || widest.diverge)) {
      const at = (complete ? ensembleTexts.atWidest : ensembleTexts.at)(valueLabel, formatHour(widest.time, timezone));
      const sentence = (widest.diverge ? ensembleTexts.diverge : ensembleTexts.close)(span(widest.low, widest.high), widest.count, ids.length);
      notes.push(`${at} : ${sentence}.`);
    }
    if (complete && fewest !== most) notes.push(ensembleTexts.varying(fewest, most));
    return notes;
  };

  return (
    <section className="stack" aria-label={texts.title} data-testid="model-comparison">
      {(!compact || answer) && (
        <>
          <h3>{texts.title}</h3>
          <p className="notice notice-warn">{texts.note}</p>
        </>
      )}
      <label className="check-line">
        <input type="checkbox" checked={fine} onChange={(event) => choose(event.target.checked ? "fine" : "main")} />
        {ensembleTexts.fine}
      </label>
      {fine && answer && <p className="hint">{ensembleTexts.fineNote}</p>}
      {!answer && <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{texts.button}</button>}
      {(step === "busy" || step === "failed") && <p role="alert" className="notice notice-warn">{texts[step]}</p>}
      <p role="status" className="hint">{step === "asking" ? texts.asking : ""}</p>
      {answer && (
        <>
          <div className="field">
            <label>
              {texts.valueLabel}
              <select value={valueId} onChange={(event) => setValueId(event.target.value as CompareValueId)}>
                {COMPARE_VALUES.map((value) => <option key={value.id} value={value.id}>{texts.values[value.id]}</option>)}
              </select>
            </label>
          </div>
          <div className="notice">{spreadNotes().map((note) => <p key={note}>{note}</p>)}</div>
          {(valueId === "temperature_2m" || valueId === "wind_gusts_10m") && (
            <p className="hint">{ensembleTexts.thresholds(SPREAD_THRESHOLDS.temperature_2m, SPREAD_THRESHOLDS.wind_gusts_10m)}</p>
          )}
          <div className={fine ? "table-scroll" : undefined} {...(fine ? { tabIndex: 0, role: "region", "aria-label": "Tableau, défilement horizontal" } : {})}>
            <table className={fine ? "forecast compare fine" : "forecast compare"}>
              <caption>Comparaison heure par heure, {valueLabel}, {day.label}</caption>
              <thead>
                <tr>
                  <th scope="col">Heure</th>
                  {models.map((model) => (
                    <th key={model.id} scope="col">
                      {model.name}
                      <small>{model.producer}</small>
                      {answer.comparison.lastTime[model.id] === null && <small>{ensembleTexts.uncovered}</small>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {day.hours.map((hour) => (
                  <tr key={hour.time}>
                    <th scope="row">{formatHour(hour.time, timezone)}</th>
                    {models.map((model) => <td key={model.id}>{cell(model.id, hour.time)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="forecast-models">
            {models.map((model) => {
              const run = answer.runs[model.id];
              const last = answer.comparison.lastTime[model.id];
              return (
                <li key={model.id}>
                  <strong>{model.name}</strong>
                  <span>{model.producer}</span>
                  <span>{model.mesh}</span>
                  <span>Dernier calcul : {run ? `${moment(run.initialised)}, publié le ${moment(run.available)}` : texts.unknownRun}</span>
                  <span>{last === null ? (fine ? ensembleTexts.uncovered : texts.none) : texts.until(moment(last))}</span>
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
