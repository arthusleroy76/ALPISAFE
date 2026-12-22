"use client";

import { useRef } from "react";
import { outingWindow, samePoint, viewDay, weatherNotices, type Passage } from "@/domain/weather/briefing";
import { groupByDay, isStale, roundPoint, upcoming, type Point } from "@/domain/weather/forecast";
import type { TrackSegment } from "@/domain/gpx/types";
import { More } from "@/components/ui/More";
import { fr } from "@/i18n/fr";
import { providers } from "@/providers";
import { AvalancheSection, EUREGIO_SOURCE } from "./AvalancheSection";
import { FrenchAvalancheSection } from "./FrenchAvalancheSection";
import type { FrenchAvalanche } from "./useFrenchAvalanche";
import type { Avalanche } from "./useAvalanche";
import { useNow } from "./useNow";
import type { ShownForecast, Weather } from "./useWeather";
import { WeatherDeeper } from "./WeatherDeeper";
import { WeatherPassages } from "./WeatherPassages";
import { WeatherAlerts, WeatherReadFirst, type HighPoint } from "./WeatherReadFirst";
import { WeatherTimeline } from "./WeatherTimeline";

export type { HighPoint, Passage };

const written = (point: Point) => {
  const { lat, lng } = roundPoint(point);
  return `${lat}, ${lng}`;
};

type ReportProps = {
  weather: Weather;
  shown: ShownForecast;
  now: number;
  passage: Passage | null;
  highPoint: HighPoint | null;
  segments: TrackSegment[] | null;
  alerts: ReturnType<typeof weatherNotices>;
  onBulletins: (() => void) | null;
};

/** La prévision affichée, en trois niveaux de lecture : à lire d'abord, à comparer, à approfondir. */
function Report({ weather, shown, now, passage, highPoint, segments, alerts, onBulletins }: ReportProps) {
  const { forecast } = shown;
  const hours = upcoming(forecast.hours, now);
  const days = groupByDay(hours, forecast.timezone);
  const outingDate = passage?.input.date ?? "";
  const view = viewDay(days, outingDate, weather.dayPick);
  const day = view.status === "shown" ? view.day : null;
  const window = view.status === "shown" && view.relation === "outing" ? outingWindow(forecast.timezone, passage) : null;

  return (
    <section className="stack wx-report" aria-labelledby="forecast-title">
      <h2 id="forecast-title">{fr.weather.forecastTitle}</h2>
      <WeatherReadFirst
        shown={shown} hours={hours} days={days} view={view} passage={passage} outingDate={outingDate} highPoint={highPoint} alerts={alerts}
        onDay={(key) => weather.pickDay(key, outingDate)} onBulletins={onBulletins}
      />
      {day && (
        <>
          <WeatherTimeline day={day} forecast={forecast} window={window} passage={passage} pick={weather.hourPick} onHour={weather.pickHour} />
          {passage && <WeatherPassages shown={shown} passage={passage} />}
        </>
      )}
      <WeatherDeeper shown={shown} day={day} point={shown.point} now={now} segments={segments} />
    </section>
  );
}

/**
 * `french` : absent quand le serveur n'a pas de clé Météo-France ; la section n'existe alors pas.
 * `highPoint` : le point le plus haut de la trace chargée, `null` sans trace ou sans altitudes.
 */
export function WeatherPanel({
  weather, avalanche, euregio, french = null, onCenter, passage = null, highPoint = null, segments = null,
}: {
  weather: Weather; avalanche: Avalanche; euregio: Avalanche; french?: FrenchAvalanche | null; onCenter: () => void;
  passage?: Passage | null; highPoint?: HighPoint | null; segments?: TrackSegment[] | null;
}) {
  const { point, step, shown, ask } = weather;
  const now = useNow();
  const current = !!shown && !!point && samePoint(shown.point, point);
  const stale = !!shown && isStale(shown.askedAt, now);
  const bulletins = useRef<HTMLDivElement>(null);
  const hasBulletins = (!!point && (providers.avalanche.enabled || providers.euregio.enabled)) || !!french;
  const notices = weatherNotices({ step, shown, point, now, outingDate: passage?.input.date ?? "", passage });
  const alerts = notices.filter((notice) => notice.id !== "phenomenon");
  // L'ancien résultat n'est jamais présenté comme le nouveau : replié dès qu'un autre point ou une demande est en cours.
  const folded = !!shown && (!current || step === "asking");
  const goToBulletins = () => {
    const target = bulletins.current;
    if (!target) return;
    target.scrollIntoView({ block: "start" });
    target.focus({ preventScroll: true });
  };

  return (
    <div className="stack wx-root">
      <section className="stack">
        <h2>{fr.weather.title}</h2>
        <p className="hint">{fr.weather.choose} <More>{fr.weather.sent}</More></p>
        <div className="wx-choices">
          <button type="button" className="button" onClick={onCenter}>{fr.weather.centerButton}</button>
          {highPoint && <button type="button" className="button" onClick={() => weather.choose({ lat: highPoint.lat, lng: highPoint.lng })}>{fr.weather.highPointButton}</button>}
        </div>
        {point && <p>Point choisi : <strong data-testid="weather-point">{written(point)}</strong></p>}
        {point && (!current || stale) && (
          <button type="button" className="button button-primary" disabled={step === "asking"} onClick={() => void ask()}>{fr.weather.askButton}</button>
        )}
        <p role="status" className="hint">{step === "asking" ? fr.weather.asking : ""}</p>
        {step === "asking" && shown && <p className="hint">{fr.weather.waiting}</p>}
      </section>
      {(!shown || folded) && <WeatherAlerts notices={alerts} />}
      {shown && (folded ? (
        <details className="more wx-details wx-previous">
          <summary>{current ? fr.weather.pendingReport(written(shown.point)) : fr.weather.previousReport(written(shown.point))}</summary>
          <Report weather={weather} shown={shown} now={now} passage={passage} highPoint={highPoint} segments={segments} alerts={[]} onBulletins={null} />
        </details>
      ) : (
        <Report key={shown.askedAt} weather={weather} shown={shown} now={now} passage={passage} highPoint={highPoint} segments={segments} alerts={alerts} onBulletins={hasBulletins ? goToBulletins : null} />
      ))}
      <div className="stack" ref={bulletins} tabIndex={-1} id="weather-bulletins">
        {point && providers.avalanche.enabled && <AvalancheSection avalanche={avalanche} point={point} />}
        {point && providers.euregio.enabled && <AvalancheSection avalanche={euregio} point={point} source={EUREGIO_SOURCE} />}
        {french && <FrenchAvalancheSection french={french} />}
      </div>
    </div>
  );
}
