import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { passageForecast } from "@/features/meteo-avalanches/meteo/logique/passage";
import type { Passage } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { frMeteoPoint } from "@/shared/i18n/fr-meteo-point";
import { Cells } from "./WeatherCells";
import type { ShownForecast } from "./useWeather";

/** La prévision du point choisi, lue à l'heure estimée de chaque passage. Une seule prévision, pas une par point. */
export function WeatherPassages({ shown, passage }: { shown: ShownForecast; passage: Passage }) {
  const { timezone } = shown.forecast;
  const answer = passageForecast(shown.forecast, passage.input, passage.rows);
  return (
    <section className="stack" aria-labelledby="passage-title" data-testid="passage-weather">
      <h4 id="passage-title">{frMeteoPoint.passage.title}</h4>
      <p className="hint">{frMeteoPoint.passage.note}</p>
      {answer.status !== "ok" ? (
        <p className="notice notice-warn">{frMeteoPoint.passage[answer.status]}</p>
      ) : (
        <table className="forecast passage">
          <caption>Prévision du point choisi, à l’heure estimée de chaque passage</caption>
          <thead>
            <tr><th scope="col">Passage</th><th scope="col">Temps</th><th scope="col">Air</th><th scope="col">Vent km/h</th><th scope="col">Précip.</th></tr>
          </thead>
          <tbody>
            {answer.stops.map((stop) => (
              <tr key={stop.name}>
                <th scope="row">
                  {stop.name}
                  <small>{stop.time === null ? "" : `vers ${formatMoment(stop.time, timezone)}`}</small>
                </th>
                {stop.hour ? <Cells hour={stop.hour} /> : <td colSpan={4}>{frMeteoPoint.passage[stop.missing ?? "hors-prevision"]}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
