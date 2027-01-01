import { extremes, longDate, outingHours, outingWindow, phenomena, phenomenonText, shortHour, type DayView, type Extreme, type Notice, type Passage, type Total } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { formatAmount, formatMoment, formatWhole, roundPoint, type Day, type Hour } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frMeteoPoint } from "@/shared/i18n/fr-meteo-point";
import { fr } from "@/shared/i18n/fr";
import { readFirstTexts } from "@/shared/i18n/fr-meteo-lecture";
import type { ShownForecast } from "./useWeather";

/** Le point haut de la trace : lu dans ses altitudes, jamais corrigé. */
export type HighPoint = { lat: number; lng: number; ele: number };

const texts = readFirstTexts;

export function WeatherAlerts({ notices }: { notices: Notice[] }) {
  if (!notices.length) return null;
  return (
    <div className="wx-alerts" tabIndex={-1} data-testid="weather-alerts">
      {notices.map((notice) => {
        const serious = notice.id === "busy" || notice.id === "failed";
        return <p key={notice.id} role={serious ? "alert" : "status"} className="notice notice-warn">{notice.text}</p>;
      })}
    </div>
  );
}

function Written({ extreme, unit, timezone }: { extreme: Extreme; unit: string; timezone: string }) {
  if (extreme.value === null || extreme.time === null) return <>{texts.notProvided}{extreme.missing ? `, ${texts.gaps(extreme.missing)}` : ""}</>;
  return <>{texts.at(`${formatWhole(extreme.value)} ${unit}`, shortHour(extreme.time, timezone))}{extreme.missing ? `, ${texts.gaps(extreme.missing)}` : ""}</>;
}
function Sum({ total, unit }: { total: Total; unit: "mm" | "cm" }) {
  if (total.value === null) return <>{texts.notProvided}</>;
  return <>{formatAmount(total.value, unit)}{total.missing ? `, ${texts.gaps(total.missing)}` : ""}</>;
}

export type ReadFirstProps = {
  shown: ShownForecast;
  hours: Hour[];
  days: Day[];
  view: DayView;
  passage: Passage | null;
  outingDate: string;
  highPoint: HighPoint | null;
  alerts: Notice[];
  onDay: (key: string) => void;
  onBulletins: (() => void) | null;
};

/** Niveau 1 : ce qui se lit sans rien ouvrir. */
export function WeatherReadFirst({ shown, hours, days, view, passage, outingDate, highPoint, alerts, onDay, onBulletins }: ReadFirstProps) {
  const { forecast, askedAt, point } = shown;
  const { timezone } = forecast;
  const moment = (time: number) => formatMoment(time, timezone);
  const { lat, lng } = roundPoint(point);
  const first = days[0];
  const last = days[days.length - 1];

  let scope = null as null | { hours: Hour[]; line: string };
  if (view.status === "shown") {
    const { day } = view;
    const window = view.relation === "outing" ? outingWindow(timezone, passage) : null;
    const inOuting = window ? outingHours(hours, window) : [];
    if (inOuting.length) scope = { hours: inOuting, line: texts.scopeOuting(shortHour(inOuting[0].time, timezone), shortHour(inOuting[inOuting.length - 1].time, timezone)) };
    else {
      const why = view.relation === "outing" ? texts.scopeUnknown : view.relation === "other" ? texts.scopeOther : "";
      scope = { hours: day.hours, line: why };
    }
  }
  const found = scope ? phenomena(scope.hours) : [];
  const withCode = scope ? scope.hours.filter((hour) => hour.code !== null).length : 0;
  const numbers = scope ? extremes(scope.hours) : null;

  return (
    <section className="wx-level stack" aria-labelledby="wx-read-title" tabIndex={-1} data-testid="weather-read">
      <h3 id="wx-read-title" className="wx-title">{frMeteoPoint.levels.read}</h3>
      <WeatherAlerts notices={alerts} />
      {days.length > 0 && (
        <div className="field">
          <label>
            {texts.day}
            <select value={view.status === "shown" ? view.day.key : ""} onChange={(event) => onDay(event.target.value)}>
              {view.status === "outside" && <option value="">{texts.pickDay}</option>}
              {days.map((day) => <option key={day.key} value={day.key}>{day.label}</option>)}
            </select>
          </label>
        </div>
      )}
      {view.status === "shown" && (
        <p data-testid="weather-day-relation">
          {view.relation === "outing" ? texts.dayOuting : view.relation === "other" ? texts.dayOther(longDate(outingDate)) : texts.dayNoDate}
        </p>
      )}
      {view.status === "outside" && (
        <p role="status" className="notice notice-warn" data-testid="weather-day-relation">{texts.outside(longDate(view.date), longDate(first.key), longDate(last.key))}</p>
      )}
      <div className="wx-read-grid">
        {scope && numbers && (
          <div className="stack">
            <section className="stack" aria-labelledby="wx-phenomena-title" data-testid="weather-phenomena">
              <h4 id="wx-phenomena-title">{texts.phenomenaTitle}</h4>
              {scope.line && <p className="hint">{scope.line}</p>}
              {withCode === 0 ? <p>{texts.noCode}</p> : found.length === 0 ? <p>{texts.noPhenomenon}</p> : (
                <ul className="wx-list">{found.map((p) => <li key={`${p.code}-${p.from}`}>{phenomenonText(p, timezone)}</li>)}</ul>
              )}
              {withCode > 0 && withCode < scope.hours.length && <p className="hint">{texts.codeGaps(scope.hours.length - withCode)}</p>}
            </section>
            <section className="stack" aria-labelledby="wx-extremes-title" data-testid="weather-extremes">
              <h4 id="wx-extremes-title">{texts.extremesTitle}</h4>
              <dl className="forecast-facts">
                <div><dt>{texts.extremes.lowestTemperature}</dt><dd><Written extreme={numbers.lowestTemperature} unit="°C" timezone={timezone} /></dd></div>
                <div><dt>{texts.extremes.strongestGust}</dt><dd><Written extreme={numbers.strongestGust} unit="km/h" timezone={timezone} /></dd></div>
                <div><dt>{texts.extremes.precipitation}</dt><dd><Sum total={numbers.precipitation} unit="mm" /></dd></div>
                <div><dt>{texts.extremes.snowfall}</dt><dd><Sum total={numbers.snowfall} unit="cm" /></dd></div>
                <div><dt>{texts.extremes.lowestFreezing}</dt><dd><Written extreme={numbers.lowestFreezing} unit="m" timezone={timezone} /></dd></div>
                <div><dt>{texts.extremes.highestFreezing}</dt><dd><Written extreme={numbers.highestFreezing} unit="m" timezone={timezone} /></dd></div>
              </dl>
            </section>
          </div>
        )}
        <dl className="forecast-facts">
          <div><dt>{texts.facts.place}</dt><dd>{texts.point(`${lat}, ${lng}`)}</dd></div>
          <div>
            <dt>{texts.facts.elevation}</dt>
            <dd>{forecast.elevation === null ? texts.elevationMissing : texts.elevation(formatWhole(forecast.elevation))}</dd>
          </div>
          {highPoint && (
            <div>
              <dt>{texts.facts.highPoint}</dt>
              <dd>{texts.highPoint(formatWhole(highPoint.ele))}<small className="wx-note">{texts.highPointNote}</small></dd>
            </div>
          )}
          {hours.length > 0 && <div><dt>{texts.facts.period}</dt><dd>{texts.period(moment(hours[0].time), moment(hours[hours.length - 1].time), timezone)}</dd></div>}
          <div><dt>{texts.facts.asked}</dt><dd>{moment(askedAt / 1000)}</dd></div>
          <div>
            <dt>{texts.facts.source}</dt>
            <dd>
              <a href="https://open-meteo.com/" rel="noopener">{texts.sourceName}</a>. {texts.sourceNote}{" "}
              <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>. {texts.sourceRound}
            </dd>
          </div>
        </dl>
      </div>
      <p className="notice notice-warn">{fr.weather.limits}</p>
      {onBulletins && <p><button type="button" className="button button-quiet" onClick={onBulletins}>{texts.avalancheLink}</button></p>}
    </section>
  );
}
