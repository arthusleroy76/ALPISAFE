import { traceLevels } from "@/features/meteo-avalanches/meteo/logique/levels";
import type { Day, Hour } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { MODELS, formatMoment, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { highestElevation } from "@/features/meteo-avalanches/meteo/logique/aloft";
import type { TrackSegment } from "@/shared/gpx/types";
import { frMeteoPoint } from "@/shared/i18n/fr-meteo-point";
import { aloftTexts } from "@/shared/i18n/fr-aloft";
import { altitudeTexts } from "@/shared/i18n/fr-altitude";
import { ensembleTexts } from "@/shared/i18n/fr-ensemble";
import { providers } from "@/shared/providers";
import { AloftSection } from "./AloftSection";
import { AltitudeLevels } from "./AltitudeLevels";
import { EnsembleRange } from "./EnsembleRange";
import { ModelComparison } from "./ModelComparison";
import { PastDaysFold } from "./PastDaysFold";
import { Row } from "./WeatherCells";
import type { ShownForecast } from "./useWeather";

/** Niveau 3 : blocs repliés. Rien de ce qui est dedans ne part tant que la personne ne le demande pas. */
export function WeatherDeeper({ shown, day, point, now, segments }: { shown: ShownForecast; day: Day | null; point: Point; now: number; segments: TrackSegment[] | null }) {
  const { forecast, runs } = shown;
  const { timezone } = forecast;
  const moment = (time: number) => formatMoment(time, timezone);
  const labels = frMeteoPoint.deeper;
  const trace = segments ? traceLevels(segments) : null;
  const traceTop = highestElevation(segments);
  const top = traceTop === null ? { elevation: forecast.elevation, source: "point" as const } : { elevation: traceTop, source: "trace" as const };
  return (
    <section className="wx-level stack" aria-labelledby="wx-deeper-title">
      <h3 id="wx-deeper-title" className="wx-title">{frMeteoPoint.levels.deeper}</h3>
      {day && (
        <>
          <details className="more wx-details">
            <summary className="button button-quiet button-petit">{labels.detail}</summary>
            <table className="forecast">
              <caption>Prévision heure par heure, {day.label}</caption>
              <thead>
                <tr><th scope="col">Heure</th><th scope="col">Temps</th><th scope="col">Air</th><th scope="col">Vent km/h</th><th scope="col">Précip.</th></tr>
              </thead>
              <tbody>{day.hours.map((hour: Hour) => <Row key={hour.time} hour={hour} timezone={timezone} />)}</tbody>
            </table>
            <p className="hint">{frMeteoPoint.legend}</p>
          </details>
          <details className="more wx-details">
            <summary className="button button-quiet button-petit">{altitudeTexts.title}</summary>
            <AltitudeLevels segments={segments} point={point} groundElevation={forecast.elevation} day={day} timezone={timezone} now={now} />
          </details>
          <details className="more wx-details">
            <summary className="button button-quiet button-petit">{aloftTexts.title}</summary>
            <AloftSection point={point} day={day} timezone={timezone} now={now} top={top} />
          </details>
          <details className="more wx-details">
            <summary className="button button-quiet button-petit">{labels.compare}</summary>
            <ModelComparison point={point} day={day} timezone={timezone} />
          </details>
          {providers.ensemble.enabled && (
            <details className="more wx-details">
              <summary className="button button-quiet button-petit">{ensembleTexts.title}</summary>
              <EnsembleRange key={`${point.lat},${point.lng}`} point={point} />
            </details>
          )}
        </>
      )}
      {trace?.status === "ok" && <PastDaysFold key={trace.levels.map((level) => `${level.lat},${level.lng}`).join(";")} levels={trace.levels} className="more wx-details" summaryClassName="button button-quiet button-petit" />}
      <details className="more wx-details">
        <summary className="button button-quiet button-petit">{labels.models}</summary>
        <p className="hint">{frMeteoPoint.models}</p>
        <ul className="forecast-models">
          {MODELS.map((model) => {
            const run = runs[model.id];
            return (
              <li key={model.id}>
                <strong>{model.name}</strong>
                <span>maille {model.mesh}, {model.reach}</span>
                <span>Dernier calcul : {run ? `${moment(run.initialised)}, publié le ${moment(run.available)}` : "heure inconnue"}</span>
              </li>
            );
          })}
        </ul>
      </details>
    </section>
  );
}
