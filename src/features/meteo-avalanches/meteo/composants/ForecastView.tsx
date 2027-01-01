"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type ComponentProps } from "react";
import { samePoint, type ShownForecast } from "@/features/meteo-avalanches/meteo/composants/useWeather";
import { ObservationEntry } from "@/features/communaute/composants/ObservationEntry";
import { DayProfile } from "@/features/meteo-avalanches/meteo/composants/DayProfile";
import { DaySlotsList } from "@/features/meteo-avalanches/meteo/composants/DaySlotsList";
import { ElsewhereLinks, ElsewhereStatus } from "@/features/preparation-sorties/composants/atelier/ElsewhereSection";
import { useElsewhere } from "@/features/preparation-sorties/composants/atelier/useElsewhere";
import { copyForDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { formatMoment, groupByDay, isStale, roundPoint } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { zonedTime } from "@/features/meteo-avalanches/meteo/logique/passage";
import { momentText } from "@/features/preparation-sorties/logique/parcours/states";
import { frMeteoPoint } from "@/shared/i18n/fr-meteo-point";
import { fr } from "@/shared/i18n/fr";
import { aloftTexts } from "@/shared/i18n/fr-aloft";
import { ensembleTexts } from "@/shared/i18n/fr-ensemble";
import { providers } from "@/shared/providers";
import { elsewhereTexts } from "@/shared/i18n/fr-elsewhere";
import { meteoTexts } from "@/shared/i18n/fr-meteo";
import { useMeteo, type MeteoPlace } from "./MeteoShell";

const t = fr.prepare.weather;
const loading = () => <p role="status" className="hint">{meteoTexts.loading}</p>;
const PlaceSnowMissing = () => <p role="alert" className="notice">{meteoTexts.snow.notLoaded}</p>;
// Téléchargé à la première ouverture du bloc, avec ses textes.
const PlaceSnow = dynamic(() => import("@/features/meteo-avalanches/meteo/composants/PlaceSnow").then((module) => module.PlaceSnow).catch(() => PlaceSnowMissing), { loading });

/** Hors de la section du jour : une mesure n'est pas une donnée du jour choisi. */
function SnowFold(props: ComponentProps<typeof PlaceSnow>) {
  const [opened, setOpened] = useState(false);
  return (
    <details className="prep-hourly" data-testid="place-snow" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary>{meteoTexts.snow.title}</summary>
      {opened && <PlaceSnow {...props} />}
    </details>
  );
}
const WeatherTimeline = dynamic(() => import("@/features/meteo-avalanches/meteo/composants/WeatherTimeline").then((module) => module.WeatherTimeline), { loading });
const AloftSection = dynamic(() => import("@/features/meteo-avalanches/meteo/composants/AloftSection").then((module) => module.AloftSection), { loading });
const EnsembleRange = dynamic(() => import("@/features/meteo-avalanches/meteo/composants/EnsembleRange").then((module) => module.EnsembleRange), { loading });
const ModelComparison = dynamic(() => import("@/features/meteo-avalanches/meteo/composants/ModelComparison").then((module) => module.ModelComparison), { loading });

const shortDay = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", timeZone: "UTC" });

/** L'heure de l'écran, à la minute : une prévision laissée ouverte finit par se dire ancienne. */
function useMinute() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function DayView({ shown, place }: { shown: ShownForecast; place: MeteoPlace }) {
  const { weather } = useMeteo();
  const [hourly, setHourly] = useState(false);
  const [aloft, setAloft] = useState(false);
  const [scenarios, setScenarios] = useState(false);
  const now = useMinute();
  const { forecast, point } = shown;
  const { timezone } = forecast;
  const days = groupByDay(forecast.hours, timezone);
  const day = days.find((item) => item.key === weather.dayPick?.key) ?? days[0];
  const copy = copyForDay(shown, day.key)!;
  const { lat, lng } = roundPoint(point);

  return (
    <>
      <fieldset className="prep-days" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
        <legend className="sr-only">{meteoTexts.days}</legend>
        {days.map((item) => (
          <label key={item.key}>
            <input type="radio" name="meteo-jour" checked={item.key === day.key} onChange={() => weather.pickDay(item.key, "")} aria-label={longDate(item.key)} />
            <span aria-hidden="true">{shortDay.format(Date.parse(`${item.key}T12:00:00Z`))}</span>
          </label>
        ))}
      </fieldset>
      <section className="prep-day" aria-labelledby="meteo-day-title">
        <div className="prep-day-head">
          <h2 id="meteo-day-title">{t.dayTitle(longDate(day.key))}</h2>
          <div className="prep-read-at">
            <p>{t.readAt(momentText(shown.askedAt))} <a href="https://open-meteo.com/" rel="noopener">{t.sourceName}</a>, <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>.</p>
            <p>{t.model}{place.kind === "massif" && ` ${t.massif}`}</p>
          </div>
        </div>
        {isStale(shown.askedAt, now) && <p className="notice notice-warn">{t.stale}</p>}
        <div className="prep-reading">
          <DayProfile slots={copy.slots} hours={day.hours} dayStart={zonedTime(day.key, "00:00", 0, timezone)!} elevation={copy.elevation} />
          <DaySlotsList slots={copy.slots} timezone={timezone} />
        </div>
        <dl className="prep-facts">
          <div><dt>{t.facts.run}</dt><dd>{copy.runAt ? formatMoment(copy.runAt, timezone) : t.unknownRun}</dd></div>
          <div><dt>{t.facts.point}</dt><dd>{place.name}, {lat.replace(".", ",")} ; {lng.replace(".", ",")}</dd></div>
          <div><dt>{t.facts.elevation}</dt><dd>{copy.elevation !== null ? t.metres(Math.round(copy.elevation).toLocaleString("fr-FR")) : t.unknownElevation}</dd></div>
        </dl>
        <p className="notice notice-warn">{fr.weather.limits}</p>
        <div className="row">
          <button type="button" className="button" disabled={weather.step === "asking"} onClick={() => void weather.ask(point)}>{t.reread}</button>
        </div>
        <details className="prep-hourly" onToggle={(event) => event.currentTarget.open && setHourly(true)}>
          <summary>{t.hourly}</summary>
          {hourly && <WeatherTimeline day={day} forecast={forecast} window={null} passage={null} pick={weather.hourPick} onHour={weather.pickHour} />}
        </details>
        <details className="prep-hourly" onToggle={(event) => event.currentTarget.open && setAloft(true)}>
          <summary>{aloftTexts.title}</summary>
          {aloft && <AloftSection key={`${lat},${lng},${shown.askedAt}`} point={point} day={day} timezone={timezone} now={now} top={{ elevation: forecast.elevation, source: "point" }} />}
        </details>
        {providers.ensemble.enabled && (
          <details className="prep-hourly" onToggle={(event) => event.currentTarget.open && setScenarios(true)}>
            <summary>{ensembleTexts.title}</summary>
            {scenarios && <EnsembleRange key={`${lat},${lng},${shown.askedAt}`} point={point} />}
          </details>
        )}
        <div className="prep-compare">
          <p>{t.oneModel}</p>
          <ModelComparison compact key={`${lat},${lng}`} point={point} day={day} timezone={timezone} />
        </div>
      </section>
      <SnowFold key={`${lat},${lng}`} place={place} elevation={forecast.elevation} day={day} timezone={timezone} now={now} />
    </>
  );
}

export function ForecastView() {
  const { place, weather } = useMeteo();
  const [sitesOpened, setSitesOpened] = useState(false);
  const found = useElsewhere(place && sitesOpened ? { lat: place.lat, lng: place.lng } : null);
  if (!place) {
    return (
      <>
        <p className="prep-none">{meteoTexts.noPlace}</p>
        <ObservationEntry />
      </>
    );
  }
  const point = { lat: place.lat, lng: place.lng };
  const sites = found?.groups.find((group) => group.need === "weather")?.links ?? [];
  const shown = weather.shown && samePoint(weather.shown.point, point) ? weather.shown : null;
  return (
    <>
      <p role="status" className="hint">{weather.step === "asking" ? t.asking : ""}</p>
      {(weather.step === "busy" || weather.step === "failed") && <p role="alert" className="notice notice-warn">{fr.weather.notices[weather.step]}</p>}
      {shown ? <DayView shown={shown} place={place} /> : (
        <div className="prep-ask">
          <button type="button" className="button button-primary" disabled={weather.step === "asking"} onClick={() => void weather.ask(point)}>{t.read}</button>
          <p className="hint">{frMeteoPoint.sentShort}</p>
        </div>
      )}
      <details className="prep-hourly" data-testid="weather-sites" onToggle={(event) => event.currentTarget.open && setSitesOpened(true)}>
        <summary>{meteoTexts.otherSites}</summary>
        <div className="stack meteo-stories">
          <p className="hint">{elsewhereTexts.intro}</p>
          <p className="hint">{elsewhereTexts.privacyPlace}</p>
          <ElsewhereStatus found={found} />
          <ElsewhereLinks links={sites} />
        </div>
      </details>
      {/* Le centre d'un massif n'est pas un lieu d'observation : il n'est pas proposé au formulaire. */}
      <ObservationEntry point={place.kind === "massif" ? null : point} recall={{ kind: "weather", point }} />
    </>
  );
}
