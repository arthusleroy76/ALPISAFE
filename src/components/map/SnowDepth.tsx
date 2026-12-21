"use client";

/** Neige au sol : le modèle (déjà reçu avec les étages) et les mesures de stations (au clic), en deux blocs séparés. */
import { useEffect, useRef, useState } from "react";
import { formatHour, formatMoment, formatWhole, type Day, type Point } from "@/domain/weather/forecast";
import type { LevelsForecast } from "@/domain/weather/levels";
import type { SnowNote } from "@/domain/weather/snow";
import { modelSnowDepth, SNOW_EXPIRED_SECONDS, SNOW_FAR_KM, SNOW_MAX_KM, SNOW_OLD_SECONDS } from "@/domain/weather/snow";
import { fetchNearbySnow, type NearbySnow } from "@/lib/snow";
import { fr } from "@/i18n/fr";
import { providers } from "@/providers";

type Step = "idle" | "asking" | "failed";

const ago = (seconds: number) => {
  const texts = fr.weather.snow.measure.ago;
  return seconds < 3600 ? texts.minutes(Math.max(1, Math.round(seconds / 60))) : texts.hours(Math.round(seconds / 3600));
};

function Model({ forecast, askedAt, day, timezone, label }: { forecast: LevelsForecast; askedAt: number; day: Day; timezone: string; label: (level: LevelsForecast["levels"][number]["level"]) => string }) {
  const texts = fr.weather.snow.model;
  const times = [day.hours[0]?.time, day.hours.at(-1)?.time].filter((t): t is number => t !== undefined);
  const unique = [...new Set(times)];
  const rows = unique.map((time) => ({ time, depths: modelSnowDepth(forecast, time) }));
  const any = rows.some((row) => row.depths.some((entry) => entry.depth !== null));
  return (
    <section className="stack" aria-labelledby="snow-model-title" data-testid="snow-model">
      <h4 id="snow-model-title">{texts.title}</h4>
      <p className="hint">{texts.method}</p>
      {!any ? <p className="notice">{texts.empty}</p> : (
        <table className="forecast levels">
          <caption>{texts.caption(day.label)}</caption>
          <thead>
            <tr>
              <th scope="col">{fr.weather.snow.hour}</th>
              {forecast.levels.map(({ level }) => <th key={`${level.role}-${level.elevation}`} scope="col">{label(level)}<small>{formatWhole(level.elevation)} m</small></th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ time, depths }) => (
              <tr key={time}>
                <th scope="row">{formatHour(time, timezone)}</th>
                {depths.map(({ level, depth }) => <td key={`${level.role}-${level.elevation}`}>{depth === null ? fr.weather.snow.missing : `${formatWhole(depth)} cm`}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="hint">{texts.calculated(formatMoment(askedAt / 1000, timezone))}</p>
    </section>
  );
}

function Measures({ point, timezone }: { point: Point; timezone: string }) {
  const texts = fr.weather.snow.measure;
  const [step, setStep] = useState<Step>("idle");
  const [answer, setAnswer] = useState<NearbySnow | null>(null);
  const latest = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  // Après la demande, le lecteur d'écran et le clavier arrivent sur le résultat, pas sur un bouton disparu.
  useEffect(() => {
    if (answer || step === "failed") heading.current?.focus();
  }, [answer, step]);
  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchNearbySnow(point);
    if (request !== latest.current) return;
    setAnswer(result.status === "failed" ? null : result);
    setStep(result.status === "failed" ? "failed" : "idle");
  };
  const noteText = (note: SnowNote) => {
    if (note === "far") return texts.notes.far(SNOW_FAR_KM);
    if (note === "old") return texts.notes.old(SNOW_OLD_SECONDS / 3600);
    if (note === "expired") return texts.notes.expired(SNOW_EXPIRED_SECONDS / 3600);
    return texts.notes["no-value"];
  };
  return (
    <section className="stack" aria-labelledby="snow-measure-title" data-testid="snow-measure">
      <h4 id="snow-measure-title" ref={heading} tabIndex={-1}>{texts.title}</h4>
      <p className="hint">{texts.france}</p>
      {!answer && <p className="hint">{texts.send}</p>}
      {!answer && <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{texts.button}</button>}
      {step === "failed" && <p role="alert" className="notice notice-warn">{texts.failed}</p>}
      <p role="status" className="hint">{step === "asking" ? texts.asking : ""}</p>
      {answer?.status === "none" && <p className="notice">{texts.none}</p>}
      {answer?.status === "ok" && (
        <>
          <p className="hint">{texts.reference}</p>
          <ul className="forecast-models">
            {answer.stations.map((station) => (
              <li key={station.code}>
                <strong>{station.label} ({station.code})</strong>
                <span>{texts.place((Math.round(station.km * 10) / 10).toLocaleString("fr-FR"), formatWhole(station.elevation))}</span>
                {station.depth !== null && station.measuredAt !== null && station.ageSeconds !== null && (
                  <span>{texts.reading(formatWhole(station.depth), formatMoment(station.measuredAt, timezone), ago(station.ageSeconds))}</span>
                )}
                {station.notes.map((note) => <span key={note} className="notice notice-warn">{noteText(note)}</span>)}
              </li>
            ))}
          </ul>
          <p className="hint">{texts.asked(formatMoment(answer.askedAt / 1000, timezone))}</p>
        </>
      )}
      <p className="hint">{texts.limits}</p>
      <p className="hint">{texts.thresholds(SNOW_FAR_KM, SNOW_OLD_SECONDS / 3600, SNOW_MAX_KM)}</p>
      <p className="hint">
        {texts.source}<a href="https://www.slf.ch" rel="noopener">{texts.sourceName}</a>{texts.licenceWord}
        <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>{texts.sourceEnd}
      </p>
    </section>
  );
}

export function SnowDepth({ forecast, askedAt, point, day, timezone, label }: {
  forecast: LevelsForecast; askedAt: number; point: Point; day: Day; timezone: string; label: (level: LevelsForecast["levels"][number]["level"]) => string;
}) {
  const texts = fr.weather.snow;
  return (
    <section className="stack" aria-labelledby="snow-title" data-testid="snow-depth">
      <h3 id="snow-title">{texts.title}</h3>
      <p className="hint">{texts.intro}</p>
      <Model forecast={forecast} askedAt={askedAt} day={day} timezone={timezone} label={label} />
      {providers.snowStations.enabled && <Measures point={point} timezone={timezone} />}
    </section>
  );
}
