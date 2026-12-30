"use client";

import type { ParsedGpx } from "@/shared/gpx/types";
import { scheduleCautions } from "@/features/preparation-sorties/logique/sortie/cautions";
import type { ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";
import { DEFAULT_TIMING, durationRange, formatDuration, PACE_LIMITS, parseAmount, passageRange, PAUSE_LIMITS, type Estimate, type Pace, type Timing } from "@/features/preparation-sorties/logique/sortie/schedule";
import { oneWayLine, PAUSES_NOTE, RULE_SOURCES, RULES_READ_ON, ruleLines } from "@/features/preparation-sorties/logique/sortie/schedule-rules";
import type { TrackStats } from "@/shared/trace/stats";
import { frAtelier } from "@/shared/i18n/fr-atelier";

const SPEEDS: Array<{ id: keyof Pace; label: string }> = [
  { id: "flatKmH", label: "À plat (km/h)" },
  { id: "ascentMH", label: "Montée (m/h)" },
  { id: "descentMH", label: "Descente (m/h)" },
];

/** « 2 h 35 » reste d'un bloc : la fourchette ne se coupe qu'entre ses mots. */
const unbroken = (text: string) => text.replace(/(\d) (h|min)\b( (?=\d\d))?/g, (_, digit, unit, gap) => `${digit}\u00a0${unit}${gap ? "\u00a0" : ""}`);

/** Une sortie enregistrée ne dit pas sous quelle règle elle l'a été : le changement est daté ici. */
const CHANGED = "Une vitesse changée remplace la règle de l’activité. Depuis le 28/12/2026, l’horaire suit l’activité : les heures d’une sortie enregistrée avant peuvent avoir changé.";

/** Champ numérique dont la saisie est gardée telle quelle ; hors bornes, il le dit. */
function Amount({ label, value, limits, onChange }: { label: string; value: string; limits: [number, number]; onChange: (value: string) => void }) {
  const wrong = value.trim() !== "" && parseAmount(value, limits) === null;
  const hint = `${label}-borne`;
  return (
    <div className="field">
      <label>
        <span>{label}</span>
        <input type="text" inputMode="decimal" autoComplete="off" value={value} aria-invalid={wrong} aria-describedby={wrong ? hint : undefined} onChange={(event) => onChange(event.target.value)} />
      </label>
      {wrong && <p id={hint} role="alert" className="field-error">Entre {limits[0]} et {limits[1]}.</p>}
    </div>
  );
}

export function ScheduleSection({ gpx, stats, timing, estimate, activity, severalDays, onChange }: {
  gpx: ParsedGpx;
  stats: TrackStats;
  timing: Timing;
  estimate: Estimate;
  activity: ActivityId | "";
  severalDays: boolean;
  onChange: (timing: Timing) => void;
}) {
  const schedule = estimate.status === "ok" ? estimate.schedule : null;
  const arrival = schedule && !severalDays ? passageRange(timing.start, schedule.lowTotalMinutes, schedule.totalMinutes) : null;
  const cautions = scheduleCautions(gpx, stats, severalDays);
  const oneWay = schedule && oneWayLine(schedule);

  if (estimate.status === "no-elevation") return <p className="notice notice-warn">{frAtelier.schedule.noElevation}</p>;
  return (
    <section aria-labelledby="schedule-title" className="stack">
      <h2 id="schedule-title">Horaire estimé</h2>
      <div className="schedule-top">
        <div className="fields">
          <div className="field">
            <label>
              <span>Heure de départ</span>
              <input type="time" value={timing.start} onChange={(event) => onChange({ ...timing, start: event.target.value })} />
            </label>
          </div>
          <Amount label="Pauses en tout (minutes)" value={timing.pause} limits={PAUSE_LIMITS} onChange={(pause) => onChange({ ...timing, pause })} />
        </div>
        {schedule ? (
          <div className="result">
            <p className="figure-label">Marche estimée <span className="pill">estimé</span></p>
            <p className="figure"><strong data-testid="schedule-duration">{unbroken(durationRange(schedule.lowWalkMinutes, schedule.walkMinutes))}</strong></p>
            <p className="hint">hors pauses et manipulations.</p>
            <p data-testid="schedule-parts">
              {[
                schedule.up.high > 0 && `Montée : ${durationRange(schedule.up.low, schedule.up.high)}.`,
                schedule.down.high > 0 && `Descente : ${durationRange(schedule.down.low, schedule.down.high)}.`,
                `Pauses saisies : ${schedule.pauseMinutes > 0 ? formatDuration(schedule.pauseMinutes) : "aucune"}.`,
              ].filter(Boolean).join(" ")}
            </p>
            {arrival && (
              <p data-testid="schedule-arrival">Arrivée estimée <strong>{arrival.text}</strong>{arrival.nextDays > 0 ? " (le lendemain ou plus tard)" : ""}</p>
            )}
            {oneWay && <p data-testid="schedule-one-way">{oneWay}</p>}
          </div>
        ) : (
          <p className="notice notice-warn">Corrige la saisie signalée pour revoir l’horaire.</p>
        )}
      </div>
      <p className="hint">{PAUSES_NOTE}</p>
      {schedule && ruleLines(schedule.rule, activity, timing.pace).map((line) => <p key={line} className="hint">{line}</p>)}
      {cautions.length > 0 && <ul className="warnings" aria-label="Limites de cet horaire">{cautions.map((text) => <li key={text}>{text}</li>)}</ul>}
      <p className="notice">{frAtelier.schedule.caution}</p>
      <details className="method">
        <summary>Méthode et vitesses</summary>
        <p>{frAtelier.schedule.method}</p>
        <p className="hint">Règles lues le {RULES_READ_ON} : {RULE_SOURCES.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.label}{" "}</a>)}</p>
        <p className="hint">{CHANGED}</p>
        <div className="fields fields-3">
          {SPEEDS.map(({ id, label }) => (
            <Amount key={id} label={label} value={timing.pace[id]} limits={PACE_LIMITS[id]} onChange={(value) => onChange({ ...timing, pace: { ...timing.pace, [id]: value } })} />
          ))}
        </div>
        <button type="button" className="button" data-tone="moyen" onClick={() => onChange({ ...timing, pace: DEFAULT_TIMING.pace })}>Revenir à la règle de l’activité</button>
      </details>
    </section>
  );
}
