"use client";

import type { RoadbookRow } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { buildStages, stageClock } from "@/features/preparation-sorties/logique/sortie/stages";
import { durationRange } from "@/features/preparation-sorties/logique/sortie/schedule";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import type { frNuits } from "@/shared/i18n/fr-etapes-jour";

/** Où dormir, quand la sortie dure plusieurs jours : la trace est coupée à ces points et chaque journée est calculée. */
export function StagesSection({ rows, days, nights, starts, onToggle, onStart, prepare }: {
  rows: RoadbookRow[];
  days: number;
  nights: string[];
  starts: string[];
  onToggle: (id: string) => void;
  onStart: (dayIndex: number, value: string) => void;
  /**
   * Les textes de « Préparer ». Avec eux, tant qu'il manque des nuits, aucune durée n'est montrée comme une journée et
   * chaque jour garde son heure de départ.
   */
  prepare?: Pick<typeof frNuits, "intro" | "noPoints" | "missing" | "full">;
}) {
  const max = days - 1;
  const choices = rows.slice(1, -1);
  const stages = buildStages(rows, nights);
  const chosen = choices.filter((row) => nights.includes(row.key)).length;
  const unsplit = !!prepare && stages.length < days;
  const startDays = Array.from({ length: prepare ? Math.max(days, stages.length) : stages.length }, (_, i) => i + 1);
  return (
    <section aria-labelledby="stages-title" className="stack">
      <h2 id="stages-title">{frAtelier.stages.title}</h2>
      <p className="hint">{prepare?.intro ?? frAtelier.stages.intro}</p>
      {choices.length === 0 ? (
        <p className="hint">{prepare?.noPoints ?? frAtelier.stages.noPoints}</p>
      ) : (
        <fieldset className="checks">
          <legend>{frAtelier.stages.nightsLegend(max)}</legend>
          {choices.map((row) => {
            const on = nights.includes(row.key);
            return (
              <label key={row.key}>
                <input type="checkbox" checked={on} disabled={!on && chosen >= max} onChange={() => onToggle(row.key)} />
                <span>
                  {row.name}
                  <small>au km {(row.distanceM / 1000).toFixed(1).replace(".", ",")}</small>
                </span>
              </label>
            );
          })}
          {chosen >= max && <p className="hint">{prepare ? chosen === max && prepare.full(max) : frAtelier.stages.full(max)}</p>}
        </fieldset>
      )}
      {unsplit ? <p className="notice notice-warn">{prepare.missing(days, chosen)}</p> : <table className="forecast stages">
        <caption>{frAtelier.stages.caption}</caption>
        <thead>
          <tr><th scope="col">Jour</th><th scope="col">Trajet</th><th scope="col">Distance</th><th scope="col">Montée</th><th scope="col">Durée</th></tr>
        </thead>
        <tbody>
          {stages.map((stage) => (
            <tr key={stage.day}>
              <th scope="row">{stage.day}</th>
              <td>De {stage.from} à {stage.to}</td>
              <td>{formatDistance(stage.distanceM)}</td>
              <td>{formatElevation(stage.ascentM)}</td>
              <td>{stage.minutes === null ? "non estimée" : durationRange(stage.minutesLow ?? stage.minutes, stage.minutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>}
      <ul className="day-starts" aria-label="Heure de départ de chaque jour">
        {startDays.map((day) => {
          const start = starts[day - 1] ?? "";
          const clock = unsplit ? { start: start || null, arrival: null, nextDay: false } : stageClock(stages[day - 1], start);
          const arrival = clock.arrival === null ? (clock.start === null ? "départ non noté" : "non estimée") : `${clock.arrival}${clock.nextDay ? " (après minuit)" : ""}`;
          return (
            <li key={day}>
              <label className="field">
                <span>Jour {day}, départ</span>
                <input type="time" className="stage-start" value={start} aria-label={`Heure de départ du jour ${day}`} onChange={(event) => onStart(day - 1, event.target.value)} />
              </label>
              <p><span className="hint">Arrivée estimée</span> <strong>{arrival}</strong></p>
            </li>
          );
        })}
      </ul>
      {!unsplit && stages.length !== days && <p className="notice notice-warn">{frAtelier.stages.mismatch(stages.length, days)}</p>}
      <p className="hint">{frAtelier.stages.note}</p>
    </section>
  );
}
