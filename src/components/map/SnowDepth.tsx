"use client";

/** Neige au sol : le modèle (déjà reçu avec les étages) et les mesures de stations (au clic), en deux blocs séparés. */
import { useRef, useState } from "react";
import { formatHour, formatMoment, formatWhole, type Day, type Point } from "@/domain/weather/forecast";
import type { LevelsForecast } from "@/domain/weather/levels";
import { modelSnowDepth, SNOW_MAX_KM } from "@/domain/weather/snow";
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
              <th scope="col">Heure</th>
              {forecast.levels.map(({ level }) => <th key={`${level.role}-${level.elevation}`} scope="col">{label(level)}<small>{formatWhole(level.elevation)} m</small></th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ time, depths }) => (
              <tr key={time}>
                <th scope="row">{formatHour(time, timezone)}</th>
                {depths.map(({ level, depth }) => <td key={`${level.role}-${level.elevation}`}>{depth === null ? "n. f." : `${formatWhole(depth)} cm`}</td>)}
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
  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchNearbySnow(point);
    if (request !== latest.current) return;
    setAnswer(result.status === "failed" ? null : result);
    setStep(result.status === "failed" ? "failed" : "idle");
  };
  return (
    <section className="stack" aria-labelledby="snow-measure-title" data-testid="snow-measure">
      <h4 id="snow-measure-title">{texts.title}</h4>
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
                {station.notes.map((note) => <span key={note} className="notice notice-warn">{texts.notes[note]}</span>)}
              </li>
            ))}
          </ul>
          <p className="hint">{texts.asked(formatMoment(answer.askedAt / 1000, timezone))}</p>
        </>
      )}
      <p className="hint">{texts.limits}</p>
      <p className="hint">{texts.attribution} Rayon de recherche : {SNOW_MAX_KM} km.</p>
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
