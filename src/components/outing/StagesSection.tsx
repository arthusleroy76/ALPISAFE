"use client";

import type { RoadbookRow } from "@/domain/outing/checkpoints";
import { buildStages } from "@/domain/outing/stages";
import { formatDuration } from "@/domain/outing/schedule";
import { formatDistance, formatElevation } from "@/domain/track/format";
import { fr } from "@/i18n/fr";

/** Où dormir, quand la sortie dure plusieurs jours : la trace est coupée à ces points et chaque journée est calculée. */
export function StagesSection({ rows, days, nights, onToggle }: {
  rows: RoadbookRow[];
  days: number;
  nights: string[];
  onToggle: (id: string) => void;
}) {
  const max = days - 1;
  const choices = rows.slice(1, -1);
  const stages = buildStages(rows, nights);
  const chosen = choices.filter((row) => nights.includes(row.key)).length;
  return (
    <section aria-labelledby="stages-title" className="stack">
      <h2 id="stages-title">{fr.stages.title}</h2>
      <p className="hint">{fr.stages.intro}</p>
      {choices.length === 0 ? (
        <p className="hint">{fr.stages.noPoints}</p>
      ) : (
        <fieldset className="checks">
          <legend>{fr.stages.nightsLegend(max)}</legend>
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
          {chosen >= max && <p className="hint">{fr.stages.full(max)}</p>}
        </fieldset>
      )}
      <table className="forecast stages">
        <caption>{fr.stages.caption}</caption>
        <thead>
          <tr><th scope="col">Jour</th><th scope="col">Trajet</th><th scope="col">Distance</th><th scope="col">Montée</th><th scope="col">Durée</th></tr>
        </thead>
        <tbody>
          {stages.map((stage) => (
            <tr key={stage.day}>
              <th scope="row">{stage.day}</th>
              <td>{stage.from} → {stage.to}</td>
              <td>{formatDistance(stage.distanceM)}</td>
              <td>{formatElevation(stage.ascentM)}</td>
              <td>{stage.minutes === null ? "non estimée" : formatDuration(stage.minutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {stages.length !== days && <p className="notice notice-warn">{fr.stages.mismatch(stages.length, days)}</p>}
      <p className="hint">{fr.stages.note}</p>
    </section>
  );
}
