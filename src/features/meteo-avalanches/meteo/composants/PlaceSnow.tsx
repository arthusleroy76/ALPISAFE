"use client";

/**
 * Hauteur de neige au sol du lieu choisi : les mesures de stations et le modèle, chacun au clic, jamais mêlés.
 * Le modèle est lu à une seule altitude, celle du lieu : plusieurs colonnes feraient croire à un gradient de neige.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fetchLevels, type LevelsAnswer } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { formatHour, formatMoment, formatWhole, isStale, roundPoint, type Day, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { groundLevels, type Level } from "@/features/meteo-avalanches/meteo/logique/levels";
import { distanceKm, modelSnowDepth } from "@/features/meteo-avalanches/meteo/logique/snow";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { meteoTexts } from "@/shared/i18n/fr-meteo";
import { snowTexts } from "@/shared/i18n/fr-neige";
import type { MeteoPlace } from "./MeteoShell";
import { hasSnowStations, SnowMeasures } from "./SnowMeasures";

const texts = snowTexts.page;
const kilometres = (km: number) => (Math.round(km * 10) / 10).toLocaleString("fr-FR");
const written = (point: Point) => {
  const { lat, lng } = roundPoint(point);
  return `${lat}, ${lng}`;
};
type Step = "idle" | "asking" | "busy" | "failed";

function Model({ level, day, timezone, now }: { level: Level; day: Day; timezone: string; now: number }) {
  const [step, setStep] = useState<Step>("idle");
  const [answer, setAnswer] = useState<Extract<LevelsAnswer, { status: "ok" }> | null>(null);
  const latest = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  // Le bouton disparaît avec la réponse : le clavier et le lecteur d'écran arrivent sur le résultat.
  useEffect(() => {
    if (answer) heading.current?.focus();
  }, [answer]);
  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchLevels([level]);
    if (request !== latest.current) return;
    if (result.status === "ok") setAnswer(result);
    setStep(result.status === "ok" ? "idle" : result.status);
  };
  const stale = answer !== null && isStale(answer.askedAt, now);
  const times = [...new Set([day.hours[0].time, day.hours.at(-1)!.time])];
  const cell = answer?.forecast.levels[0].cell;
  const rows = answer ? times.map((time) => ({ time, depth: modelSnowDepth(answer.forecast, time)[0].depth })) : [];
  return (
    <section className="stack" aria-labelledby="place-snow-model-title" data-testid="place-snow-model">
      <h3 id="place-snow-model-title" ref={heading} tabIndex={-1}>{snowTexts.model.title}</h3>
      <p className="hint">{texts.cell}</p>
      <p className="hint">{texts.jumps}</p>
      {!answer && <p className="hint">{texts.send(written(level), formatWhole(level.elevation))}</p>}
      {stale && <p role="status" className="notice notice-warn">{texts.stale}</p>}
      {(!answer || stale) && <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{texts.button}</button>}
      {(step === "busy" || step === "failed") && <p role="alert" className="notice notice-warn">{texts[step]}</p>}
      <p role="status" className="hint">{step === "asking" ? texts.asking : ""}</p>
      {answer && (rows.every((row) => row.depth === null) ? <p className="notice">{texts.empty}</p> : (
        <table className="forecast">
          <caption>{texts.caption(longDate(day.key))}</caption>
          <thead>
            <tr><th scope="col">{snowTexts.hour}</th><th scope="col">{texts.column}</th></tr>
          </thead>
          <tbody>
            {rows.map(({ time, depth }) => (
              <tr key={time}>
                <th scope="row">{formatHour(time, timezone)}</th>
                <td>{depth === null ? snowTexts.missing : `${formatWhole(depth)} cm`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      {cell && <p className="hint">{texts.asked(formatWhole(level.elevation), kilometres(distanceKm(level, cell)), written(cell))}</p>}
      {answer && <p className="hint">{snowTexts.model.calculated(formatMoment(answer.askedAt / 1000, timezone))}</p>}
      <p className="hint">
        {texts.source.before}<a href="https://open-meteo.com/" rel="noopener">{texts.source.name}</a>{texts.source.model}
        <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">{texts.source.licence}</a>{texts.source.end}
      </p>
    </section>
  );
}

export function PlaceSnow({ place, elevation, day, timezone, now }: { place: MeteoPlace; elevation: number | null; day: Day; timezone: string; now: number }) {
  const point = { lat: place.lat, lng: place.lng };
  const level = groundLevels(point, elevation)?.[0];
  return (
    <div className="stack place-snow">
      <p className="hint">{texts.intro.before}<Link href={meteoTexts.pages.avalanche.path}>{texts.intro.link}</Link>{texts.intro.after}</p>
      {hasSnowStations && (
        <SnowMeasures point={point} timezone={timezone} heading="h3" reference={`${texts.latest} ${place.kind === "massif" ? texts.aroundMassif : texts.aroundPlace}`} />
      )}
      {level ? <Model level={level} day={day} timezone={timezone} now={now} /> : (
        <section className="stack" data-testid="place-snow-model">
          <h3>{snowTexts.model.title}</h3>
          <p className="notice">{texts.noElevation}</p>
        </section>
      )}
    </div>
  );
}
