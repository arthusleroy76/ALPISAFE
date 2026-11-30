"use client";

import type { ParsedGpx } from "@/domain/gpx/types";
import type { ActivityId } from "@/domain/outing/rating";
import { DEFAULT_TIMING, formatDuration, PACE_LIMITS, parseAmount, passageTime, PAUSE_LIMITS, type Estimate, type Pace, type Timing } from "@/domain/outing/schedule";
import type { TrackStats } from "@/domain/track/stats";
import { fr } from "@/i18n/fr";

const SPEEDS: Array<{ id: keyof Pace; label: string }> = [
  { id: "flatKmH", label: "À plat (km/h)" },
  { id: "ascentMH", label: "Montée (m/h)" },
  { id: "descentMH", label: "Descente (m/h)" },
];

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
  const arrival = estimate.status === "ok" && !severalDays ? passageTime(timing.start, estimate.schedule.totalMinutes) : null;
  const cautions = [
    activity && activity !== "randonnee" && fr.schedule.otherActivity[activity],
    severalDays && fr.schedule.severalDays,
    stats.elevation === "partial" && "Altitude incomplète : la durée est probablement sous-estimée.",
    stats.segmentCount > 1 && "La coupure de la trace n’est pas comptée : ajoute le temps pour la franchir.",
    gpx.segments.some((s) => s.source === "route") && "Route en lignes droites : la distance et la durée réelles sont probablement plus grandes.",
  ].filter((text): text is string => !!text);

  if (estimate.status === "no-elevation") return <p className="notice notice-warn">{fr.schedule.noElevation}</p>;
  return (
    <section aria-labelledby="schedule-title" className="stack">
      <h2 id="schedule-title">Horaire estimé</h2>
      <div className="fields">
        <div className="field">
          <label>
            <span>Heure de départ</span>
            <input type="time" value={timing.start} onChange={(event) => onChange({ ...timing, start: event.target.value })} />
          </label>
        </div>
        <Amount label="Pauses en tout (minutes)" value={timing.pause} limits={PAUSE_LIMITS} onChange={(pause) => onChange({ ...timing, pause })} />
      </div>
      {estimate.status === "ok" ? (
        <div className="result">
          <p>Durée estimée <strong data-testid="schedule-duration">{formatDuration(estimate.schedule.totalMinutes)}</strong></p>
          {estimate.schedule.pauseMinutes > 0 && (
            <p className="hint">{formatDuration(estimate.schedule.walkMinutes)} de marche et {formatDuration(estimate.schedule.pauseMinutes)} de pauses.</p>
          )}
          {arrival && (
            <p data-testid="schedule-arrival">Arrivée estimée vers <strong>{arrival.clock}</strong>{arrival.nextDays > 0 ? " (le lendemain ou plus tard)" : ""}</p>
          )}
        </div>
      ) : (
        <p className="notice notice-warn">Corrige la saisie signalée pour revoir l’horaire.</p>
      )}
      {cautions.length > 0 && <ul className="warnings" aria-label="Limites de cet horaire">{cautions.map((text) => <li key={text}>{text}</li>)}</ul>}
      <p className="notice">{fr.schedule.caution}</p>
      <details className="method">
        <summary>Méthode et vitesses</summary>
        <p>{fr.schedule.method}</p>
        <div className="fields fields-3">
          {SPEEDS.map(({ id, label }) => (
            <Amount key={id} label={label} value={timing.pace[id]} limits={PACE_LIMITS[id]} onChange={(value) => onChange({ ...timing, pace: { ...timing.pace, [id]: value } })} />
          ))}
        </div>
        <button type="button" className="button" onClick={() => onChange({ ...timing, pace: DEFAULT_TIMING.pace })}>Revenir aux vitesses de départ</button>
      </details>
    </section>
  );
}
