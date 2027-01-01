import { useLayoutEffect, useRef } from "react";
import { hourDeltas, outingHours, shortHour, writtenValue, type DeltaId, type OutingWindow, type Passage } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { formatAmount, formatWhole, weatherLabel, type Day, type Forecast, type Hour } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { passageForecast } from "@/features/meteo-avalanches/meteo/logique/passage";
import { More } from "@/ui/composants/More";
import { frMeteoPoint } from "@/shared/i18n/fr-meteo-point";
import { fr } from "@/shared/i18n/fr";
import type { PickedHour } from "./useWeather";

const texts = frMeteoPoint.timeline;
const VALUES: DeltaId[] = ["code", "temperature", "wind", "gusts", "precipitation", "snowfall", "freezing", "cloud"];

type Props = {
  day: Day;
  forecast: Forecast;
  /** Fenêtre de la sortie, seulement quand le jour affiché est celui de la sortie. */
  window: OutingWindow | null;
  passage: Passage | null;
  pick: PickedHour;
  onHour: (time: number) => void;
};

/** Niveau 2 : la frise du jour, une colonne par heure, chacune un vrai bouton radio. */
export function WeatherTimeline({ day, forecast, window, passage, pick, onHour }: Props) {
  const { timezone } = forecast;
  const inOuting = new Set((window ? outingHours(day.hours, window) : []).map((hour) => hour.time));
  const gusts = day.hours.flatMap((hour) => (hour.gusts === null ? [] : [hour.gusts]));
  const top = Math.max(0, ...gusts);

  const names = new Map<number, string[]>();
  const answer = window && passage ? passageForecast(forecast, passage.input, passage.rows) : null;
  if (answer?.status === "ok") {
    for (const stop of answer.stops) if (stop.hour) names.set(stop.hour.time, [...(names.get(stop.hour.time) ?? []), stop.name]);
  }

  const chosen = day.hours.find((hour) => hour.time === pick?.time) ?? null;
  const scroller = useRef<HTMLDivElement>(null);
  const anchor = chosen?.time ?? day.hours.find((hour) => inOuting.has(hour.time))?.time ?? null;
  // La bande montre l'heure choisie, sinon le départ : sans cela elle s'ouvre à 0 h. Seule la bande défile, jamais le panneau.
  useLayoutEffect(() => {
    const box = scroller.current;
    const column = box?.querySelector<HTMLElement>(`input[value="${anchor}"]`)?.parentElement;
    if (!box || !column) return;
    const keys = box.querySelector<HTMLElement>(".wx-keys")?.offsetWidth ?? 0;
    const frame = box.getBoundingClientRect();
    const cell = column.getBoundingClientRect();
    if (!chosen || cell.left < frame.left + keys || cell.right > frame.right) box.scrollLeft += cell.left - frame.left - keys;
  }, [anchor, chosen, day.key]);
  const before = chosen && pick?.before != null ? (day.hours.find((hour) => hour.time === pick.before) ?? null) : null;
  const deltas = chosen && before ? hourDeltas(chosen, before, timezone) : [];
  const label = (hour: Hour) => {
    const marked = [...(inOuting.has(hour.time) ? [texts.outing] : []), ...(names.get(hour.time) ?? [])];
    return [
      shortHour(hour.time, timezone), ...(marked.length ? [marked.join(", ")] : []),
      `${weatherLabel(hour.code) ?? texts.notProvided}`,
      `${hour.temperature === null ? texts.notProvided : `${formatWhole(hour.temperature)} °C`}`,
      `${texts.gusts} ${hour.gusts === null ? texts.notProvided : `${formatWhole(hour.gusts)} km/h`}`,
      `${formatAmount(hour.precipitation, "mm")}`,
    ].join(", ");
  };

  return (
    <section className="wx-level stack" aria-labelledby="wx-compare-title" data-testid="weather-timeline">
      <h3 id="wx-compare-title" className="wx-title">{frMeteoPoint.levels.compare}</h3>
      <p className="hint">{texts.hint} <More label="Lecture de la frise">{texts.hintDetail} {texts.hintKeys} {texts.gustsScale(`${formatWhole(top)} km/h`)}</More></p>
      <fieldset className="wx-frise">
        <legend>{texts.legend(day.label)}</legend>
        <div ref={scroller} className="wx-scroll">
          <div className="wx-strip" data-bare={window ? undefined : "true"}>
            <div className="wx-keys" aria-hidden="true">
              <span>{window && texts.outing}</span><span>Heure</span><span>Temps</span><span>Air</span><span>Rafales</span><span /><span>Précip.</span>
            </div>
            {day.hours.map((hour) => {
              const share = top > 0 && hour.gusts !== null ? Math.round((hour.gusts / top) * 100) : 0;
              return (
                <label key={hour.time} className="wx-col" data-outing={inOuting.has(hour.time) ? "true" : undefined}>
                  <input type="radio" name="wx-hour" value={hour.time} checked={chosen?.time === hour.time} aria-label={label(hour)} onChange={() => onHour(hour.time)} />
                  <span className="wx-names" aria-hidden="true">
                    {inOuting.has(hour.time) && <b>{texts.outing}</b>}
                    {names.get(hour.time)?.map((name) => <em key={name}>{name}</em>)}
                  </span>
                  <span className="wx-hour" aria-hidden="true">{shortHour(hour.time, timezone)}</span>
                  <span className="wx-sky" aria-hidden="true">{weatherLabel(hour.code) ?? <span className="wx-nf">{texts.notProvided}</span>}</span>
                  <span className="wx-temp" aria-hidden="true">{hour.temperature === null ? <span className="wx-nf">{texts.notProvided}</span> : `${formatWhole(hour.temperature)} °C`}</span>
                  <span className="wx-bar" aria-hidden="true">
                    {hour.gusts === null ? <i className="wx-nf" /> : <i style={{ height: `${share}%` }} />}
                  </span>
                  <span className="wx-gust" aria-hidden="true">{hour.gusts === null ? <span className="wx-nf">{texts.notProvided}</span> : `${formatWhole(hour.gusts)} km/h`}</span>
                  <span className="wx-rain" aria-hidden="true">{hour.precipitation === null ? <span className="wx-nf">{texts.notProvided}</span> : formatAmount(hour.precipitation, "mm")}</span>
                </label>
              );
            })}
          </div>
        </div>
      </fieldset>
      <p className="hint">{texts.notProvidedHint}{window ? ` ${texts.outingNote}` : ""}</p>
      <div className="wx-chosen" data-testid="weather-chosen">
        {chosen ? (
          <>
            <h4>{texts.chosen(shortHour(chosen.time, timezone))}</h4>
            <dl className="forecast-facts">
              {VALUES.map((id) => {
                const written = writtenValue(id, chosen);
                return <div key={id}><dt>{fr.weather.delta.labels[id]}</dt><dd className={written.startsWith("n. f.") ? "wx-nf" : undefined}>{written}</dd></div>;
              })}
            </dl>
            <div role="status" data-testid="weather-gap">
              {before ? (
                <>
                  <h5>{texts.gapTitle(shortHour(before.time, timezone))}</h5>
                  <ul className="wx-list">{deltas.map((delta) => <li key={delta.id}>{delta.text}</li>)}</ul>
                </>
              ) : <p className="hint">{texts.first}</p>}
            </div>
          </>
        ) : <p className="hint">{texts.none}</p>}
      </div>
    </section>
  );
}
