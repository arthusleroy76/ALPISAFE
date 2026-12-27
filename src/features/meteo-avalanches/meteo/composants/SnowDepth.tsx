"use client";

/** Neige au sol, un seul bloc replié : le modèle (déjà reçu avec les étages) et les mesures de stations (au clic), séparés. */
import { formatHour, formatMoment, formatWhole, type Day, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { LevelsForecast } from "@/features/meteo-avalanches/meteo/logique/levels";
import { modelSnowDepth } from "@/features/meteo-avalanches/meteo/logique/snow";
import { snowTexts } from "@/shared/i18n/fr-neige";
import { providers } from "@/shared/providers";
import { SnowMeasures } from "./SnowMeasures";

function Model({ forecast, askedAt, day, timezone, label }: { forecast: LevelsForecast; askedAt: number; day: Day; timezone: string; label: (level: LevelsForecast["levels"][number]["level"]) => string }) {
  const texts = snowTexts.model;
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
              <th scope="col">{snowTexts.hour}</th>
              {forecast.levels.map(({ level }) => <th key={`${level.role}-${level.elevation}`} scope="col">{label(level)}<small>{formatWhole(level.elevation)} m</small></th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ time, depths }) => (
              <tr key={time}>
                <th scope="row">{formatHour(time, timezone)}</th>
                {depths.map(({ level, depth }) => <td key={`${level.role}-${level.elevation}`}>{depth === null ? snowTexts.missing : `${formatWhole(depth)} cm`}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="hint">{texts.calculated(formatMoment(askedAt / 1000, timezone))}</p>
    </section>
  );
}

export function SnowDepth({ forecast, askedAt, point, day, timezone, label }: {
  forecast: LevelsForecast; askedAt: number; point: Point; day: Day; timezone: string; label: (level: LevelsForecast["levels"][number]["level"]) => string;
}) {
  const texts = snowTexts;
  return (
    <details className="more wx-details" data-testid="snow-depth">
      <summary>{texts.summary}</summary>
      <div className="stack">
        <p className="hint">{texts.intro}</p>
        <Model forecast={forecast} askedAt={askedAt} day={day} timezone={timezone} label={label} />
        {(providers.snowStations.enabled || providers.nivoFr.enabled || providers.meteoSwiss.enabled || providers.tyrolStations.enabled || providers.geosphere.enabled || providers.bolzano.enabled || providers.piemonte.enabled || providers.trentino.enabled) && <SnowMeasures point={point} timezone={timezone} />}
      </div>
    </details>
  );
}
