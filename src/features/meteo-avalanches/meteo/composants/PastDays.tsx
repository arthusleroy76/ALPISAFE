"use client";

/** Les 14 derniers jours d'après le modèle, aux altitudes de la trace. Rien ne part avant le clic. */
import { useRef, useState } from "react";
import { compass, formatAmount, formatClock, formatMoment, formatWhole, roundPoint } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { Level } from "@/features/meteo-avalanches/meteo/logique/levels";
import { dateIn, summarisePast, type Gust, type PastDay, type PastSummary } from "@/features/meteo-avalanches/meteo/logique/past-days";
import { fetchPastDays, type PastAnswer } from "@/features/meteo-avalanches/meteo/donnees/past-days";
import { altitudeTexts } from "@/shared/i18n/fr-altitude";
import { pastDaysTexts as t } from "@/shared/i18n/fr-quatorze-jours";
import { useNow } from "@/shared/hooks/useNow";

type Step = "idle" | "asking" | "busy" | "failed";
type Shown = Extract<PastAnswer, { status: "ok" }>;

const DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
const date = (key: string) => DATE.format(Date.parse(key)).replace(/^1 /, "1er ");
const gustFacts = (gust: Gust) => [formatWhole(gust.speed), date(gust.day), compass(gust.direction)] as const;

function values(day: PastDay) {
  return [
    day.snowfall === null ? t.absent.snow : t.snow(formatAmount(day.snowfall, "cm")),
    day.rain === null ? t.absent.rain : t.rain(formatAmount(day.rain, "mm")),
    day.min === null || day.max === null ? t.absent.air : t.air(formatWhole(day.min), formatWhole(day.max)),
    day.gust === null ? t.absent.gust : t.gust(formatWhole(day.gust.speed), compass(day.gust.direction)),
    day.freezing === null ? t.absent.freezing : t.freezing(formatWhole(day.freezing.min), formatWhole(day.freezing.max)),
    ...(day.missing ? [t.hoursMissing(day.missing)] : []),
  ].join(" · ");
}

function LastSnow({ snow, hour }: { snow: PastSummary["snow"]; hour: string }) {
  if (snow.status === "unknown") return <p className="notice">{t.snowUnknown}</p>;
  if (snow.status === "none") return <><p>{t.noSnow}</p>{snow.partial && <p className="notice">{t.partialNone}</p>}</>;
  const { from, to, partial, started, ongoing } = snow;
  return (
    <>
      <p>{t.lastSnow({ total: formatWhole(snow.total), from: date(from), to: date(to), atLeast: partial || started, started, hour: ongoing ? hour : null })}</p>
      {partial && <p className="notice">{t.partialTotal}</p>}
      {snow.during && <p>{t.during(...gustFacts(snow.during))}</p>}
      {snow.since && <p>{t.since(...gustFacts(snow.since))}</p>}
      <p className="hint">{t.windCaveat}</p>
    </>
  );
}

/** `heading` : le niveau du titre de la liste, selon les titres de la page qui l'accueille. */
export function PastDays({ levels, heading: Heading = "h4" }: { levels: Level[]; heading?: "h3" | "h4" }) {
  const [step, setStep] = useState<Step>("idle");
  const [shown, setShown] = useState<Shown | null>(null);
  const [picked, setPicked] = useState(levels.length - 1);
  const latest = useRef(0);
  const now = useNow();

  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchPastDays(levels);
    if (request !== latest.current) return;
    if (result.status === "ok") setShown(result);
    setStep(result.status === "ok" ? "idle" : result.status);
  };

  const coordinates = [...new Set(levels.map((level) => { const { lat, lng } = roundPoint(level); return `${lat}, ${lng}`; }))].join(" ; ");
  const level = shown?.past.levels[picked] ?? null;
  const summary = shown && level ? summarisePast(level, shown.past.times, shown.past.timezone, shown.askedAt) : null;
  const altitude = level ? formatWhole(level.level.elevation) : "";
  const hour = shown ? formatClock(shown.askedAt / 1000, shown.past.timezone) : "";
  const dayChanged = !!shown && now > shown.askedAt && dateIn(shown.past.timezone).format(now) !== dateIn(shown.past.timezone).format(shown.askedAt);

  return (
    <div className="stack" data-testid="past-days">
      <p className="hint">{t.intro}</p>
      {!shown && <p className="hint">{altitudeTexts.sendTrace(coordinates)}</p>}
      {!shown && <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{t.button}</button>}
      {(step === "busy" || step === "failed") && <p role="alert" className="notice notice-warn">{t[step]}</p>}
      <p role="status" className="hint">{step === "asking" ? t.asking : ""}</p>
      {shown && summary && (
        <>
          {dayChanged && (
            <>
              <p className="notice notice-warn">{t.dateChanged}</p>
              <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{t.again}</button>
            </>
          )}
          <div className="field">
            <label>
              <span>{t.pick}</span>
              <select value={picked} onChange={(event) => setPicked(Number(event.target.value))}>
                {levels.map((entry, index) => <option key={index} value={index}>{t.level(t.roles[entry.role], formatWhole(entry.elevation))}</option>)}
              </select>
            </label>
          </div>
          <LastSnow snow={summary.snow} hour={hour} />
          <p>{t.nights(summary.nights.below, summary.nights.counted)}</p>
          {summary.nights.ongoing && <p className="hint">{t.nightOngoing}</p>}
          {summary.nights.uncounted > 0 && <p className="hint">{t.uncounted(summary.nights.uncounted)}</p>}
          {summary.missing > 0 && <p className="notice">{t.missing(summary.missing)}</p>}
          <Heading>{t.list(altitude)}</Heading>
          <ul className="forecast-models">
            {summary.days.map((day, index) => (
              <li key={day.key}>
                <strong>{date(day.key)}{index === summary.days.length - 1 ? `, ${t.until(hour)}` : ""}</strong>
                <span>{values(day)}</span>
              </li>
            )).reverse()}
          </ul>
          <ul className="limits">{t.limits.map((limit) => <li key={limit}>{limit}</li>)}</ul>
          <p className="hint">{t.source(formatMoment(shown.askedAt / 1000, shown.past.timezone))}</p>
        </>
      )}
    </div>
  );
}
