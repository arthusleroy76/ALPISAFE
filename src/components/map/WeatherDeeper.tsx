import type { Day, Hour } from "@/domain/weather/forecast";
import { MODELS, formatMoment, type Point } from "@/domain/weather/forecast";
import { fr } from "@/i18n/fr";
import { ModelComparison } from "./ModelComparison";
import { Row } from "./WeatherCells";
import type { ShownForecast } from "./useWeather";

/** Niveau 3 : trois blocs repliés. Rien de ce qui est dedans ne part tant que la personne ne le demande pas. */
export function WeatherDeeper({ shown, day, point }: { shown: ShownForecast; day: Day | null; point: Point }) {
  const { forecast, runs } = shown;
  const { timezone } = forecast;
  const moment = (time: number) => formatMoment(time, timezone);
  const labels = fr.weather.deeper;
  return (
    <section className="wx-level stack" aria-labelledby="wx-deeper-title">
      <h3 id="wx-deeper-title" className="wx-eyebrow">{fr.weather.levels.deeper}</h3>
      {day && (
        <>
          <details className="more wx-details">
            <summary>{labels.detail}</summary>
            <table className="forecast">
              <caption>Prévision heure par heure, {day.label}</caption>
              <thead>
                <tr><th scope="col">Heure</th><th scope="col">Temps</th><th scope="col">Air</th><th scope="col">Vent km/h</th><th scope="col">Précip.</th></tr>
              </thead>
              <tbody>{day.hours.map((hour: Hour) => <Row key={hour.time} hour={hour} timezone={timezone} />)}</tbody>
            </table>
            <p className="hint">{fr.weather.legend}</p>
          </details>
          <details className="more wx-details">
            <summary>{labels.compare}</summary>
            <ModelComparison point={point} day={day} timezone={timezone} />
          </details>
        </>
      )}
      <details className="more wx-details">
        <summary>{labels.models}</summary>
        <p className="hint">{fr.weather.models}</p>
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
