"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { samePoint } from "@/components/map/useWeather";
import type { SavedOuting } from "@/domain/outing/saved";
import { withContent, withForecastRead, withWhen } from "@/domain/prepare/draft";
import { NOTE_MAX, placeKey, prepHref, type PrepPlace } from "@/domain/prepare/prep";
import { momentText, prepStates } from "@/domain/prepare/states";
import { addDays, localDay, reach, runTimeFor, weatherCopy } from "@/domain/prepare/weather-slots";
import { longDate } from "@/domain/weather/briefing";
import { FORECAST_DAYS, formatMoment, groupByDay, isStale, roundPoint } from "@/domain/weather/forecast";
import { zonedTime } from "@/domain/weather/passage";
import { fr } from "@/i18n/fr";
import { providers } from "@/providers";
import { DayProfile } from "./DayProfile";
import { DaySlotsList } from "./DaySlotsList";
import { Gate, NeedPlace } from "./Gate";
import { MiniMap } from "./MiniMap";
import { useParcours, useStepVisit } from "./PrepContext";

const t = fr.prepare.weather;
const loading = () => <p role="status" className="hint">{fr.prepare.loading}</p>;
const WeatherTimeline = dynamic(() => import("@/components/map/WeatherTimeline").then((module) => module.WeatherTimeline), { loading });
const ModelComparison = dynamic(() => import("@/components/map/ModelComparison").then((module) => module.ModelComparison), { loading });

const shortDay = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", timeZone: "UTC" });

function Forecast({ outing, place }: { outing: SavedOuting; place: PrepPlace }) {
  const { update, weather, now } = useParcours();
  const { date } = outing.details;
  const period = outing.prep?.period ?? null;
  const read = outing.prep?.weather.read ?? null;
  const { reasons } = prepStates(outing).meteo;
  const [picked, setPicked] = useState<{ day: string; date: string } | null>(null);
  const [askedFor, setAskedFor] = useState("");
  const [hourly, setHourly] = useState(false);

  const today = localDay(new Date(now));
  const line = Array.from({ length: FORECAST_DAYS }, (_, i) => addDays(today, i));
  const inLine = (day: string | undefined) => (day && line.includes(day) ? day : undefined);
  const start = period && period.from < today ? today : period?.from;
  const day = inLine(picked && picked.date === date ? picked.day : undefined) ?? inLine(date) ?? inLine(start) ?? inLine(read?.day) ?? today;
  const range = reach(date || period || "", new Date(now));
  const readable = range.status === "in" || range.status === "none";
  const point = { lat: place.lat, lng: place.lng };

  // La réponse en mémoire ne sert que si c'est celle qui est notée, au même endroit.
  const live = read && !reasons.length && weather.shown && weather.shown.askedAt === read.askedAt && samePoint(weather.shown.point, point) ? weather.shown : null;
  const liveDays = live ? groupByDay(live.forecast.hours, live.forecast.timezone) : [];
  const liveDay = liveDays.find((item) => item.key === day) ?? null;
  const dayStart = (key: string, timezone: string) => zonedTime(key, "00:00", 0, timezone)!;
  const copyOf = (key: string, shown: NonNullable<typeof weather.shown>) => {
    const found = groupByDay(shown.forecast.hours, shown.forecast.timezone).find((item) => item.key === key);
    return found ? weatherCopy(found, shown.forecast, runTimeFor(shown.runs, dayStart(key, shown.forecast.timezone), shown.askedAt / 1000)) : null;
  };
  const copy = live ? (liveDay ? copyOf(day, live) : null) : read && !reasons.length && read.day === day ? read.copy : null;

  const ask = async () => {
    const key = placeKey(place);
    setAskedFor(key);
    const answer = await weather.ask(point);
    if (answer?.status !== "ok") return;
    update((current) => {
      // Le lieu a pu changer pendant l'attente : cette réponse n'est plus la sienne.
      if (current.id !== outing.id || placeKey(current.prep?.place ?? null) !== key) return current;
      const shown = { ...answer, point };
      const wanted = current.details.date || day;
      const stored = copyOf(wanted, shown) ? wanted : day;
      return withForecastRead(current, answer.askedAt, stored, copyOf(stored, shown));
    });
  };

  const takeDate = () => {
    update((current) => {
      const dated = withWhen(current, { date: day });
      return read ? withForecastRead(dated, read.askedAt, day, copy) : dated;
    });
  };

  const mine = askedFor === placeKey(place);
  const asking = mine && weather.step === "asking";
  const trouble = mine && (weather.step === "busy" || weather.step === "failed") ? fr.weather.notices[weather.step] : null;
  const readButton = (label: string, primary: boolean) =>
    readable && <button type="button" className={primary ? "button button-primary" : "button"} disabled={asking} onClick={() => void ask()}>{label}</button>;
  const changeDate = <Link className="button" href={`${prepHref("lieu", outing.id)}#date`}>{date || period ? fr.prepare.changeDate : fr.prepare.addDate}</Link>;
  const { lat, lng } = roundPoint(point);

  return (
    <>
      <fieldset className="prep-days">
        <legend className="sr-only">{t.days}</legend>
        {line.map((key) => (
          <label key={key} data-outing={key === date || (!!period && key >= period.from && key <= period.to) || undefined}>
            <input type="radio" name={`jour-${outing.id}`} checked={key === day} onChange={() => setPicked({ day: key, date })} aria-label={key === date ? `${longDate(key)}, ${t.outing}` : longDate(key)} />
            <span aria-hidden="true">{shortDay.format(Date.parse(`${key}T12:00:00Z`))}</span>
            <small aria-hidden="true">{key === date ? t.outing : ""}</small>
          </label>
        ))}
      </fieldset>

      <div className="prep-meteo-state" aria-live="polite">
        {range.status === "none" && <p>{fr.prepare.date.empty}</p>}
        {range.status === "beyond" && <p className="notice">{t.beyond(longDate(range.readableFrom!))}</p>}
        {range.status === "past" && <p className="notice">{t.past}</p>}
        {reasons.length > 0 && <div className="notice notice-warn">{reasons.map((reason) => <p key={reason}>{reason}</p>)}</div>}
        {asking && <p role="status">{t.asking}</p>}
        {read && !reasons.length && isStale(read.askedAt, now) && <p className="notice notice-warn">{t.stale}</p>}
      </div>
      {trouble && <p role="alert" className="notice notice-warn">{trouble}</p>}

      {!read || reasons.length ? (
        <div className="prep-ask">
          {!read && <p className="prep-none">{t.notRead}</p>}
          <div className="row">
            {readButton(read ? t.reread : t.read, true)}
            {range.status !== "in" && changeDate}
          </div>
          <p className="hint">{fr.weather.sent}</p>
        </div>
      ) : (
        <section className="prep-day" aria-labelledby="prep-day-title">
          <div className="prep-day-head">
            <h2 id="prep-day-title">{t.dayTitle(longDate(day))}</h2>
            <p className="prep-read-at">{live ? t.readAt(momentText(read.askedAt)) : t.copyAt(momentText(read.askedAt))}</p>
          </div>
          {copy ? (
            <div className="prep-reading">
              <DayProfile slots={copy.slots} hours={liveDay?.hours ?? null} dayStart={liveDay ? dayStart(day, copy.timezone) : 0} elevation={copy.elevation} />
              <DaySlotsList slots={copy.slots} timezone={copy.timezone} />
            </div>
          ) : <p className="notice">{live ? t.notCovered(longDate(day)) : t.copyOneDay(longDate(read.day))}</p>}
          <dl className="prep-facts">
            <div><dt>{t.facts.source}</dt><dd><a href="https://open-meteo.com/" rel="noopener">{t.sourceName}</a>, <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a></dd></div>
            <div><dt>{t.facts.asked}</dt><dd>{momentText(read.askedAt)}</dd></div>
            <div><dt>{t.facts.run}</dt><dd>{copy?.runAt ? formatMoment(copy.runAt, copy.timezone) : t.unknownRun}</dd></div>
            <div><dt>{t.facts.point}</dt><dd>{place.name}, {lat.replace(".", ",")} ; {lng.replace(".", ",")}</dd></div>
            <div><dt>{t.facts.elevation}</dt><dd>{copy && copy.elevation !== null ? t.metres(Math.round(copy.elevation).toLocaleString("fr-FR")) : t.unknownElevation}</dd></div>
          </dl>
          {place.kind === "massif" && <p className="notice">{t.massif}</p>}
          <p className="notice notice-warn">{fr.weather.limits}</p>
          <div className="row">
            {copy && day !== date && <button type="button" className="button" onClick={takeDate}>{t.takeDate}</button>}
            {readButton(t.reread, false)}
          </div>
          {live && liveDay ? (
            <>
              <details className="prep-hourly" onToggle={(event) => event.currentTarget.open && setHourly(true)}>
                <summary>{t.hourly}</summary>
                {hourly && <WeatherTimeline day={liveDay} forecast={live.forecast} window={null} passage={null} pick={weather.hourPick} onHour={weather.pickHour} />}
              </details>
              <div className="prep-compare">
                <p>{t.oneModel}</p>
                <ModelComparison compact key={`${lat},${lng}`} point={point} day={liveDay} timezone={live.forecast.timezone} />
              </div>
            </>
          ) : (
            <>
              <p className="prep-one-model">{t.oneModel}</p>
              <p className="hint">{t.hourlyCopy}</p>
            </>
          )}
        </section>
      )}
    </>
  );
}

function Body() {
  useStepVisit("meteo");
  const { outing, update } = useParcours();
  const place = outing?.prep?.place;
  if (!outing || !place) return <NeedPlace />;
  if (!providers.weather.enabled) return <p className="notice">{t.disabled}</p>;
  return (
    <>
      <MiniMap step="meteo" />
      <Forecast key={outing.id} outing={outing} place={place} />
      <div className="field prep-note">
        <label>
          {t.note}
          <textarea
            maxLength={NOTE_MAX} rows={3} value={outing.prep!.weather.note}
            onChange={(event) => update((current) => withContent(current, "meteo", { prep: { weather: { ...current.prep!.weather, note: event.target.value } } }))}
          />
        </label>
      </div>
    </>
  );
}

export default function MeteoStep() {
  return <Gate><Body /></Gate>;
}
