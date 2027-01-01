/** Les valeurs du modèle aux altitudes de la trace : les mêmes à l'étape Météo, sur Relire, hors ligne et sur papier. */
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { formatHour, formatMoment, formatWhole } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { TopPassage } from "@/features/preparation-sorties/logique/parcours/high-passage";
import { dayParts, type LevelSummary, type Reading, type TopRead } from "@/features/preparation-sorties/logique/parcours/weather-top";
import { duringText, nightWindow, outingWindow, uncoveredDays } from "@/features/preparation-sorties/logique/parcours/weather-top-values";
import { Fragment, type ReactNode } from "react";
import { topTexts as t } from "@/shared/i18n/fr-point-haut";

const value = (found: number | null, unit: string) => (found === null ? t.missing : `${formatWhole(found)} ${unit}`);
const range = (low: number | null, high: number | null, unit: string) => (low === null || high === null ? t.missing : t.range(formatWhole(low), formatWhole(high), unit));
/** Ce qui manque s'écrit à côté de la valeur : un extrême sur des heures manquantes n'est pas complet. */
const holes = (text: string, missing: number, expected: number) => (missing > 0 ? `${text} (${t.holes(missing, expected)})` : text);

export function TopValues({ top: { askedAt, day: outingDay, values }, passage, start, days, passages }: {
  top: TopRead; passage: TopPassage | null;
  /** L'heure de départ saisie maintenant. */
  start: string;
  /** Nombre de jours de la sortie ; `null` : saisie illisible. */
  days: number | null;
  /** Le bloc « Aux heures de passage », avant les limites et la source qui valent aussi pour lui. */
  passages?: ReactNode;
}) {
  const { timezone, night, basis, during } = values;
  const parts = dayParts(values);
  const tripOff = uncoveredDays({ shown: parts.map((part) => part.day), outing: outingDay, days });
  const dateOf = (at: number) => longDate(new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at * 1000));
  const high = values.levels[values.levels.length - 1];
  const hour = (time: number) => formatHour(time, timezone);
  const timed = ({ value: found, time }: Reading, unit: string) => (found === null || time === null ? t.missing : `${value(found, unit)} ${t.at(hour(time))}`);
  // « Hors du domaine » ne se dit que si toutes les heures sont connues.
  const feels = (level: LevelSummary) => {
    const { value: found, time } = level.feels;
    if (found !== null) return holes(`${formatWhole(found)} ${t.at(hour(time!))}`, level.feelsMissing, level.expected);
    return level.feelsMissing ? holes(t.missing, level.feelsMissing, level.expected) : t.feelsNone;
  };
  const gust = (level: LevelSummary) => holes(timed(level.gust, "km/h"), level.gustMissing, level.expected);
  const freezing = (level: LevelSummary) => holes(range(level.freezingMin, level.freezingMax, "m"), level.freezingMissing, level.expected);
  const air = (level: LevelSummary) => holes(range(level.temperatureMin, level.temperatureMax, "°C"), level.missing, level.expected);
  // Le jour n'a pas bougé (sinon la copie serait écartée), mais la nuit ou les heures peuvent ne plus suivre.
  const now = outingWindow(outingDay, start, passage, timezone);
  // Un séjour n'a ni heure de passage ni heures « pendant » : un autre départ n'y change rien.
  const moved = basis !== "sejour" && (values.start !== start || (!!basis && (
    basis !== (passage ? "passage" : "depart")
    || nightWindow(outingDay, start, passage, timezone)?.to !== night.to
    || now?.from !== during?.from || now?.to !== during?.to
  )));
  const dated = (title: string, day: string) => (parts.length > 1 ? `${title}, ${longDate(day)}` : title);
  return (
    <div className="stack prep-top" data-testid="point-haut">
      {basis && (
        <p>
          {basis === "sejour" ? t.tripDays : basis === "depart" ? t.dayDeparture(longDate(values.day)) : parts.length > 1 ? t.dayAcross(longDate(parts[0].day), longDate(parts[1].day)) : t.dayPassage(longDate(values.day))}
        </p>
      )}
      {moved && <p className="notice notice-warn">{t.schedule}</p>}
      {tripOff && <p className="notice notice-warn">{t.tripOff(tripOff.map(longDate).join(", "))}</p>}
      {parts.map(({ day, levels }, index) => {
        const top = levels[levels.length - 1];
        return (
          <Fragment key={day}>
            <h3>{t.dayTitle(longDate(day), formatWhole(top.elevation))}</h3>
            <dl className="prep-facts">
              <div><dt>{t.feels}</dt><dd>{feels(top)}</dd></div>
              <div><dt>{t.gust}</dt><dd>{gust(top)}</dd></div>
              <div><dt>{t.freezing}</dt><dd>{freezing(top)}</dd></div>
              <div><dt>{t.temperature}</dt><dd>{air(top)}</dd></div>
            </dl>
            {index === 0 && during && <p>{t.feels}. {duringText(during, timezone)}</p>}
            <p className="hint">{t.feelsDetail}</p>

            <h4>{dated(t.levelsTitle, day)}</h4>
            <dl className="prep-facts">
              {levels.map((level) => (
                <div key={level.role}>
                  <dt>{t.roles[level.role]}, {formatWhole(level.elevation)} m</dt>
                  <dd>
                    {t.temperature} : {air(level)}<br />
                    {t.feels} : {feels(level)}<br />
                    {t.gust} : {gust(level)}<br />
                    {t.freezing} : {freezing(level)}
                  </dd>
                </div>
              ))}
            </dl>
          </Fragment>
        );
      })}

      <h4>{t.nightTitle}</h4>
      <p>
        {t.night(
          dateOf(night.from), dateOf(night.to), formatWhole(high.elevation),
          holes(range(night.temperatureMin, night.temperatureMax, "°C"), night.missing, night.expected),
          holes(night.cloud === null ? t.missing : `${night.cloud} %`, night.cloudMissing, night.expected),
          holes(range(night.freezingMin, night.freezingMax, "m"), night.freezingMissing, night.expected),
        )}
      </p>
      <p><strong>{t.nightLimit}</strong></p>
      <p className="hint">{t.nightWindow(night.until.replace(":", " h "))}{night.cut && ` ${t.nightCut}`}</p>

      {parts.map(({ day, levels, storm, cape }) => {
        const stormGaps = levels.filter((level) => level.codeMissing > 0).map((level) => t.stormHoles(t.roles[level.role], level.codeMissing, level.expected));
        const capeMissing = Math.max(...levels.map((level) => level.capeMissing));
        return (
          <Fragment key={day}>
            <h4>{dated(t.stormTitle, day)}</h4>
            <p>
              {storm.hours.length ? t.storm(storm.hours.map((found) => t.stormHour(hour(found.time), found.code)).join(", ")) : storm.known ? t.noStorm : t.stormUnknown}
              {stormGaps.length > 0 && ` ${stormGaps.join(" ")}`}
            </p>
            <p>{t.cape(holes(timed(cape, "J/kg"), capeMissing, levels[levels.length - 1].expected))}</p>
          </Fragment>
        );
      })}
      {passage && <p>{t.passage(passage.when, passage.start)}</p>}
      {passages}
      <p className="hint">{t.stormFlat} {t.stormLimit} <a href="https://www.meteoalarm.org" rel="noopener">{t.vigilance}</a></p>

      <p className="hint">{t.limit}</p>
      <p className="hint">{t.source(formatMoment(askedAt / 1000, timezone))}</p>
    </div>
  );
}
