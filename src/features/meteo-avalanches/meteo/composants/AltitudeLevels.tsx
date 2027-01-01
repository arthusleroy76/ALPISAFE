"use client";

/** Prévision à trois altitudes, pour le jour déjà choisi dans la prévision. Rien ne part avant le clic. */
import { useMemo, useRef, useState } from "react";
import type { TrackSegment } from "@/shared/gpx/types";
import { formatAmount, formatHour, formatMoment, formatWhole, isStale, roundPoint, type Day, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { modelSpread, planLevels, type Level, type LevelHour, type LevelsPlan } from "@/features/meteo-avalanches/meteo/logique/levels";
import { fetchComparison, fetchLevels, type ComparisonAnswer, type LevelsAnswer } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { altitudeTexts } from "@/shared/i18n/fr-altitude";
import { frMeteoPoint } from "@/shared/i18n/fr-meteo-point";
import { SnowDepth } from "./SnowDepth";
import type { CompareValueId } from "@/features/meteo-avalanches/meteo/logique/compare";

type Step = "idle" | "asking" | "busy" | "failed";
type Shown = Extract<LevelsAnswer, { status: "ok" }>;
type Comparison = Extract<ComparisonAnswer, { status: "ok" }>;

const written = (level: { lat: number; lng: number }) => {
  const { lat, lng } = roundPoint(level);
  return `${lat}, ${lng}`;
};

function Cell({ hour }: { hour: LevelHour }) {
  return (
    <td>
      {hour.temperature === null ? altitudeTexts.missing : `${formatWhole(hour.temperature)} °C`}
      <small>vent {formatWhole(hour.wind)}, raf. {formatWhole(hour.gusts)} km/h</small>
      <small>{formatAmount(hour.precipitation, "mm")}, neige <span>{formatAmount(hour.snowfall, "cm")}</span></small>
      <small>{hour.freezing === null ? `0 °C : ${altitudeTexts.missing}` : <>0 °C à <span>{formatWhole(hour.freezing)} m</span></>}</small>
    </td>
  );
}

/** Les stations se cherchent autour de l'étage du milieu de la prévision affichée : mesure et modèle portent sur la même demande. */
const searchPoint = (forecast: Shown["forecast"]): Point => {
  const { level } = forecast.levels[Math.floor(forecast.levels.length / 2)];
  return { lat: level.lat, lng: level.lng };
};

const spreadText = (value: CompareValueId, amount: number) => {
  if (value === "precipitation") return formatAmount(amount, "mm");
  if (value === "snowfall") return formatAmount(amount, "cm");
  return `${formatWhole(amount)} ${value === "temperature_2m" ? "°C" : "km/h"}`;
};

function Divergence({ high, day, timezone }: { high: Level; day: Day; timezone: string }) {
  const texts = altitudeTexts.compare;
  const [step, setStep] = useState<Step>("idle");
  const [answer, setAnswer] = useState<Comparison | null>(null);
  const latest = useRef(0);
  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchComparison({ lat: high.lat, lng: high.lng }, { elevation: high.elevation });
    if (request !== latest.current) return;
    if (result.status === "ok") setAnswer(result);
    setStep(result.status === "ok" ? "idle" : result.status);
  };
  const spreads = answer ? modelSpread(answer.comparison, day.hours.map((hour) => hour.time)) : null;
  const counted = spreads?.filter((spread) => spread.maxSpread !== null) ?? [];
  return (
    <section className="stack" aria-labelledby="levels-compare-title" data-testid="levels-divergence">
      <h4 id="levels-compare-title">{texts.title}</h4>
      <p className="hint">{texts.note}</p>
      {!answer && <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{texts.button}</button>}
      {(step === "busy" || step === "failed") && <p role="alert" className="notice notice-warn">{texts[step]}</p>}
      <p role="status" className="hint">{step === "asking" ? texts.asking : ""}</p>
      {spreads && (counted.length === 0 ? <p className="notice">{texts.none}</p> : (
        <ul className="forecast-models">
          {counted.map((spread) => (
            <li key={spread.value}>
              {texts.line(frMeteoPoint.compare.values[spread.value], spreadText(spread.value, spread.maxSpread!), spreadText(spread.value, spread.threshold), spread.hoursOver, spread.hoursCompared)}
            </li>
          ))}
        </ul>
      ))}
      {answer && <p className="hint">{texts.asked(formatMoment(answer.askedAt / 1000, timezone))}</p>}
    </section>
  );
}

export function AltitudeLevels({
  segments, point, groundElevation, day, timezone, now, preloaded = null,
}: {
  segments: TrackSegment[] | null; point: Point; groundElevation: number | null; day: Day; timezone: string; now: number;
  /** Une réponse déjà demandée pour ces étages : rien n'est redemandé. */
  preloaded?: Extract<LevelsAnswer, { status: "ok" }> | null;
}) {
  const texts = altitudeTexts;
  const plan: LevelsPlan = useMemo(() => planLevels(segments, point, groundElevation), [segments, point, groundElevation]);
  const [step, setStep] = useState<Step>("idle");
  const [shown, setShown] = useState<Shown | null>(preloaded);
  const latest = useRef(0);

  if (plan.source === "none") return <section className="stack" data-testid="altitude-levels"><h3>{texts.title}</h3><p className="notice">{texts.noGround}</p></section>;

  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchLevels(plan.levels);
    if (request !== latest.current) return;
    if (result.status === "ok") setShown(result);
    setStep(result.status === "ok" ? "idle" : result.status);
  };

  const coordinates = [...new Set(plan.levels.map(written))].join(" ; ");
  const byTime = shown ? new Map(shown.forecast.times.map((time, index) => [time, index])) : null;
  const high = plan.levels.at(-1)!;

  return (
    <section className="stack" aria-labelledby="levels-title" data-testid="altitude-levels">
      <h3 id="levels-title">{texts.title}</h3>
      <p className="hint">{texts.intro}</p>
      {plan.fallback && <p className="hint">{texts.fallback[plan.fallback]}</p>}
      {!shown && <p className="hint">{plan.source === "trace" ? texts.sendTrace(coordinates) : texts.sendPoint(coordinates)}</p>}
      {!shown && <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{texts.button}</button>}
      {(step === "busy" || step === "failed") && <p role="alert" className="notice notice-warn">{texts[step]}</p>}
      <p role="status" className="hint">{step === "asking" ? texts.asking : ""}</p>
      {shown && byTime && (
        <>
          <p className="notice notice-warn">{texts.limit}</p>
          {isStale(shown.askedAt, now) && <p role="status" className="notice notice-warn">{texts.stale}</p>}
          <table className="forecast levels">
            <caption>{texts.caption(day.label)}</caption>
            <thead>
              <tr>
                <th scope="col">{texts.hour}</th>
                {shown.forecast.levels.map(({ level }) => (
                  <th key={`${level.role}-${level.elevation}`} scope="col">
                    {texts.roles[level.role]}
                    <small>{formatWhole(level.elevation)} m</small>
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
                    {shown.forecast.levels.map(({ level, hours }) => (index === undefined ? <td key={`${level.role}-${level.elevation}`}>{texts.missing}</td> : <Cell key={`${level.role}-${level.elevation}`} hour={hours[index]} />))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <ul className="forecast-models">
            {shown.forecast.levels.map(({ level, cell }) => (
              <li key={`${level.role}-${level.elevation}`}>
                <strong>{texts.roles[level.role]}, {formatWhole(level.elevation)} m</strong>
                <span>Point demandé {written(level)}, {texts.cell(written(cell))}</span>
              </li>
            ))}
          </ul>
          <p className="hint">{texts.freezing}</p>
          <p className="hint">{texts.rainSnow}</p>
          <p className="hint">{texts.asked(formatMoment(shown.askedAt / 1000, timezone))}</p>
          <Divergence high={high} day={day} timezone={timezone} />
          <SnowDepth
            forecast={shown.forecast} askedAt={shown.askedAt} day={day} timezone={timezone}
            point={searchPoint(shown.forecast)}
            label={(level) => texts.roles[level.role]}
          />
        </>
      )}
    </section>
  );
}
