"use client";

/** Nuages, orage et vent en altitude libre, pour le jour déjà choisi dans la prévision. Rien ne part avant le clic. */
import { useRef, useState } from "react";
import { ALOFT_MODELS, allUnderMesh, aroundTop, windLevels, type AloftHour, type AloftModelId, type LevelWind } from "@/features/meteo-avalanches/meteo/logique/aloft";
import { compass, formatHour, formatMoment, formatWhole, isStale, roundPoint, type Day, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { fetchAloft, type AloftAnswer } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { aloftTexts as texts } from "@/shared/i18n/fr-aloft";
import { More } from "@/ui/composants/More";
import { Segmented } from "@/ui/composants/Segmented";

type Step = "idle" | "asking" | "busy" | "outside" | "failed";
type Answer = Extract<AloftAnswer, { status: "ok" }>;

const measure = (value: number | null | undefined, unit: string) => (value === null || value === undefined ? texts.missing : `${formatWhole(value)} ${unit}`);

/** `winds` : les niveaux gardés pour cette heure ; vide sans vent à montrer. */
function Cells({ hour, winds, underMesh }: { hour: AloftHour | undefined; winds: LevelWind[]; underMesh: boolean }) {
  const minutes = hour && hour.sunshine !== null ? hour.sunshine / 60 : null;
  return (
    <>
      <td>
        {texts.cloud.low} {measure(hour?.cloudLow, "%")}
        <small>{texts.cloud.mid} <span>{measure(hour?.cloudMid, "%")}</span></small>
        <small>{texts.cloud.high} <span>{measure(hour?.cloudHigh, "%")}</span></small>
      </td>
      <td>
        {measure(hour?.probability, "%")}
        <small>{texts.snowLine}{hour && hour.snowLine !== null ? <> à <span>{formatWhole(hour.snowLine)} m</span></> : ` : ${texts.missing}`}</small>
      </td>
      <td>
        {measure(minutes, "min")}
        <small>CAPE <span>{measure(hour?.cape, "J/kg")}</span></small>
      </td>
      <td>
        {winds.length ? winds.map(({ level, speed, direction, height }) => (
          <span key={level} style={{ display: "block" }}>
            <small>{texts.towards} <span>{measure(height === null ? null : Math.round(height / 10) * 10, "m")}</span> : </small>
            <span>{measure(speed, "km/h")}</span> {texts.from} {compass(direction) ?? texts.missing}
          </span>
        )) : underMesh ? <small>{texts.underMesh}</small> : texts.noWind}
      </td>
    </>
  );
}

/** `top` : le point haut de la trace, sinon l'altitude du point choisi ; il décide des deux niveaux demandés. */
export type Top = { elevation: number | null; source: "trace" | "point" };

export function AloftSection({ point, day, timezone, now, top }: { point: Point; day: Day; timezone: string; now: number; top: Top }) {
  const [step, setStep] = useState<Step>("idle");
  const [model, setModel] = useState<AloftModelId>("dwd_icon_seamless");
  const [answers, setAnswers] = useState<Partial<Record<string, Answer>>>({});
  const latest = useRef(0);
  const levels = windLevels(top.elevation);
  const serves = ALOFT_MODELS.find(({ id }) => id === model)!.levels;
  const key = `${model} ${levels?.join(" ")}` as const;

  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchAloft(point, model, levels);
    if (request !== latest.current) return;
    if (result.status === "ok") setAnswers((kept) => ({ ...kept, [key]: result }));
    setStep(result.status === "ok" ? "idle" : result.status);
  };

  /** Une demande encore en cours pour l'autre modèle est abandonnée : sa réponse ne s'affiche pas sous celui-ci. */
  const choose = (next: AloftModelId) => {
    latest.current += 1;
    setStep("idle");
    setModel(next);
  };

  const { lat, lng } = roundPoint(point);
  const answer = answers[key];
  const stale = !!answer && isStale(answer.askedAt, now);
  const byTime = answer ? new Map(answer.forecast.times.map((time, index) => [time, answer.forecast.hours[index]])) : null;

  return (
    <section className="stack" aria-label={texts.title} data-testid="aloft">
      <p className="hint">{texts.intro}</p>
      <Segmented legend={texts.modelLegend} value={model} options={ALOFT_MODELS.map(({ id }) => ({ value: id, label: texts.models[id].label }))} onChange={choose} />
      <p className="hint">{texts.models[model].note}</p>
      {serves && (
        <p className="hint">
          {levels ? `${texts.freeWind} ${texts.top[top.source](formatWhole(Math.round(top.elevation!)))}` : top.elevation === null ? texts.noElevation : texts.tooLow}
        </p>
      )}
      {(!answer || stale) && (
        <>
          <p className="hint">{texts.send(`${lat}, ${lng}`)}</p>
          <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{texts.button}</button>
        </>
      )}
      {(step === "busy" || step === "outside" || step === "failed") && <p role="alert" className="notice notice-warn">{texts[step]}</p>}
      <p role="status" className="hint">{step === "asking" ? texts.asking : ""}</p>
      {answer && byTime && (
        <>
          {stale && <p role="status" className="notice notice-warn">{texts.stale}</p>}
          <table className="forecast">
            <caption>{texts.caption(day.label, texts.models[model].label)}</caption>
            <thead>
              <tr>
                {Object.values(texts.columns).map((column) => <th key={column} scope="col">{column}</th>)}
              </tr>
            </thead>
            <tbody>
              {day.hours.map((hour) => (
                <tr key={hour.time}>
                  <th scope="row">{formatHour(hour.time, timezone)}</th>
                  <Cells hour={byTime.get(hour.time)} winds={levels ? aroundTop(byTime.get(hour.time)?.winds ?? [], top.elevation!, answer.forecast.mesh) : []}
                    underMesh={!!levels && allUnderMesh(byTime.get(hour.time)?.winds ?? [], answer.forecast.mesh)} />
                </tr>
              ))}
            </tbody>
          </table>
          {texts.limits.map((limit) => <p key={limit} className="hint">{limit}</p>)}
          <p className="hint">
            {texts.definitionsLabel} <More label={texts.definitionsLabel}>{texts.definitions.map((line) => <span key={line} style={{ display: "block" }}>{line}</span>)}</More>
          </p>
          <p className="hint">{texts.asked(formatMoment(answer.askedAt / 1000, timezone))}</p>
        </>
      )}
    </section>
  );
}
