"use client";

/** Nuages, orage et vent en altitude libre, pour le jour déjà choisi dans la prévision. Rien ne part avant le clic. */
import { useRef, useState } from "react";
import type { AloftHour } from "@/domain/weather/aloft";
import { compass, formatHour, formatMoment, formatWhole, isStale, roundPoint, type Day, type Point } from "@/domain/weather/forecast";
import { fetchAloft, type AloftAnswer } from "@/lib/weather";
import { aloftTexts as texts } from "@/i18n/fr-aloft";
import { More } from "@/components/ui/More";

type Step = "idle" | "asking" | "busy" | "failed";
type Answer = Extract<AloftAnswer, { status: "ok" }>;

const measure = (value: number | null | undefined, unit: string) => (value === null || value === undefined ? texts.missing : `${formatWhole(value)} ${unit}`);

function Cells({ hour }: { hour: AloftHour | undefined }) {
  const minutes = hour && hour.sunshine !== null ? hour.sunshine / 60 : null;
  const height = hour && hour.windHeight !== null ? Math.round(hour.windHeight / 100) * 100 : null;
  const from = compass(hour?.direction ?? null) ?? texts.missing;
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
        {from} <span>{measure(hour?.wind, "km/h")}</span>
        <small>{texts.towards} <span>{measure(height, "m")}</span></small>
      </td>
    </>
  );
}

export function AloftSection({ point, day, timezone, now }: { point: Point; day: Day; timezone: string; now: number }) {
  const [step, setStep] = useState<Step>("idle");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const latest = useRef(0);

  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchAloft(point);
    if (request !== latest.current) return;
    if (result.status === "ok") setAnswer(result);
    setStep(result.status === "ok" ? "idle" : result.status);
  };

  const { lat, lng } = roundPoint(point);
  const byTime = answer ? new Map(answer.forecast.times.map((time, index) => [time, answer.forecast.hours[index]])) : null;

  return (
    <section className="stack" aria-label={texts.title} data-testid="aloft">
      {!answer && (
        <>
          <p className="hint">{texts.intro}</p>
          <p className="hint">{texts.send(`${lat}, ${lng}`)}</p>
          <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{texts.button}</button>
        </>
      )}
      {(step === "busy" || step === "failed") && <p role="alert" className="notice notice-warn">{texts[step]}</p>}
      <p role="status" className="hint">{step === "asking" ? texts.asking : ""}</p>
      {answer && byTime && (
        <>
          {isStale(answer.askedAt, now) && <p role="status" className="notice notice-warn">{texts.stale}</p>}
          <table className="forecast">
            <caption>{texts.caption(day.label)}</caption>
            <thead>
              <tr>
                {Object.values(texts.columns).map((column) => <th key={column} scope="col">{column}</th>)}
              </tr>
            </thead>
            <tbody>
              {day.hours.map((hour) => (
                <tr key={hour.time}>
                  <th scope="row">{formatHour(hour.time, timezone)}</th>
                  <Cells hour={byTime.get(hour.time)} />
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
