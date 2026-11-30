"use client";

import { useEffect, useState } from "react";
import {
  compass, formatAmount, formatHour, formatMoment, formatWhole, groupByDay, isStale, MODELS, roundPoint, upcoming, weatherLabel, type Hour, type Point,
} from "@/domain/weather/forecast";
import { fr } from "@/i18n/fr";
import { samePoint, type ShownForecast, type Weather } from "./useWeather";

/** L'heure de l'appareil, relue chaque minute : une prévision vieillit pendant qu'on la regarde. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const written = (point: Point) => {
  const { lat, lng } = roundPoint(point);
  return `${lat}, ${lng}`;
};

function Row({ hour, timezone }: { hour: Hour; timezone: string }) {
  const direction = compass(hour.direction);
  return (
    <tr>
      <th scope="row">{formatHour(hour.time, timezone)}</th>
      <td>
        {weatherLabel(hour.code) ?? "n. f."}
        <small>nuages {hour.cloud === null ? "n. f." : `${formatWhole(hour.cloud)} %`}</small>
      </td>
      <td>
        {hour.temperature === null ? "n. f." : `${formatWhole(hour.temperature)} °C`}
        <small>{hour.freezing === null ? "0 °C : n. f." : <>0 °C à <span>{formatWhole(hour.freezing)} m</span></>}</small>
      </td>
      <td>
        {direction ? `${direction} ` : ""}{formatWhole(hour.wind)}
        <small>raf. {formatWhole(hour.gusts)}</small>
      </td>
      <td>
        {formatAmount(hour.precipitation, "mm")}
        <small>neige <span>{formatAmount(hour.snowfall, "cm")}</span></small>
      </td>
    </tr>
  );
}

function Report({ shown, now }: { shown: ShownForecast; now: number }) {
  const { forecast, runs, askedAt, point } = shown;
  const { timezone } = forecast;
  const hours = upcoming(forecast.hours, now);
  const days = groupByDay(hours, timezone);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const day = days.find((d) => d.key === dayKey) ?? days[0];
  const moment = (time: number) => formatMoment(time, timezone);

  return (
    <section className="stack" aria-labelledby="forecast-title">
      <h2 id="forecast-title">{fr.weather.forecastTitle}</h2>
      <dl className="forecast-facts">
        <div><dt>Lieu</dt><dd>Point {written(point)}</dd></div>
        <div><dt>Altitude retenue</dt><dd>{forecast.elevation === null ? "non fournie" : `${formatWhole(forecast.elevation)} m, tirée par le service d’un modèle de terrain à 90 m`}</dd></div>
        {hours.length > 0 && <div><dt>Période</dt><dd>Valable du {moment(hours[0].time)} au {moment(hours[hours.length - 1].time)}, heures du point ({timezone})</dd></div>}
        <div><dt>Réception</dt><dd>Demandée le {moment(askedAt / 1000)}</dd></div>
      </dl>
      <p className="notice notice-warn">{fr.weather.limits}</p>
      {!day && <p className="notice notice-warn">{fr.weather.over}</p>}
      {day && (
        <>
          <div className="field">
            <label>
              Jour
              <select value={day.key} onChange={(event) => setDayKey(event.target.value)}>
                {days.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
              </select>
            </label>
          </div>
          <table className="forecast">
            <caption>Prévision heure par heure, {day.label}</caption>
            <thead>
              <tr><th scope="col">Heure</th><th scope="col">Temps</th><th scope="col">Air</th><th scope="col">Vent km/h</th><th scope="col">Précip.</th></tr>
            </thead>
            <tbody>{day.hours.map((hour) => <Row key={hour.time} hour={hour} timezone={timezone} />)}</tbody>
          </table>
          <p className="hint">{fr.weather.legend}</p>
        </>
      )}
      <h3>{fr.weather.modelsTitle}</h3>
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
      <p className="hint">
        <a href="https://open-meteo.com/" rel="noopener">Weather data by Open-Meteo.com</a>, licence <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>. Valeurs arrondies par AlpiSafe à l’affichage.
      </p>
    </section>
  );
}

export function WeatherPanel({ weather, onCenter }: { weather: Weather; onCenter: () => void }) {
  const { point, step, shown, ask } = weather;
  const now = useNow();
  const current = shown && point && samePoint(shown.point, point);
  const stale = !!shown && isStale(shown.askedAt, now);

  return (
    <div className="stack">
      <section className="stack">
        <h2>{fr.weather.title}</h2>
        <p className="hint">{fr.weather.choose}</p>
        <button type="button" className="button" onClick={onCenter}>Prendre le centre de la carte</button>
        {point && (
          <>
            <p>Point choisi : <strong data-testid="weather-point">{written(point)}</strong></p>
            <p className="hint">{fr.weather.sent}</p>
          </>
        )}
        {shown && point && !current && <p role="status" className="notice">{fr.weather.previous}</p>}
        {current && stale && <p role="status" className="notice notice-warn">{fr.weather.stale}</p>}
        {step === "busy" || step === "failed" ? <p role="alert" className="notice notice-warn">{fr.weather[step]}</p> : null}
        {point && (!current || stale) && (
          <button type="button" className="button button-primary" disabled={step === "asking"} onClick={() => void ask()}>Demander la prévision</button>
        )}
        <p role="status" className="hint">{step === "asking" ? fr.weather.asking : ""}</p>
      </section>
      {shown && <Report key={shown.askedAt} shown={shown} now={now} />}
    </div>
  );
}
