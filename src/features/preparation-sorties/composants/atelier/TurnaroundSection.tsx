"use client";

import type { RoadbookRow } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { passageRange } from "@/features/preparation-sorties/logique/sortie/schedule";
import { checkTurnaround, PLAN_B_NOTE_MAX, type PlanB } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { frAtelier } from "@/shared/i18n/fr-atelier";

export function TurnaroundSection({ rows, start, planB, onChange, pointOnly = false }: {
  rows: RoadbookRow[];
  start: string;
  planB: PlanB;
  onChange: (planB: PlanB) => void;
  /** Seulement le choix du point et ses alertes : l'heure limite et la note sont saisies ailleurs sur la page. */
  pointOnly?: boolean;
}) {
  const point = rows.slice(1).find((row) => row.key === planB.checkpoint) ?? null;
  const at = point && point.minutes !== null ? passageRange(start, point.minutesLow ?? point.minutes, point.minutes) : null;
  const { status } = checkTurnaround(planB.limit, start, point?.minutes ?? null);
  return (
    <section aria-labelledby={pointOnly ? undefined : "planb-title"} className="stack">
      {!pointOnly && <h2 id="planb-title">Plan B</h2>}
      <div className="fields">
        <div className="field">
          <label>
            <span>Point de demi-tour</span>
            <select value={point?.key ?? ""} onChange={(event) => onChange({ ...planB, checkpoint: event.target.value })}>
              <option value="">Choisis un point</option>
              {rows.slice(1).map((row) => <option key={row.key} value={row.key}>{row.name}</option>)}
            </select>
          </label>
        </div>
        {!pointOnly && (
          <div className="field">
            <label>
              <span>Heure limite à ce point</span>
              <input type="time" value={planB.limit} onChange={(event) => onChange({ ...planB, limit: event.target.value })} />
            </label>
          </div>
        )}
      </div>
      <div data-testid="turnaround" role="status" className="stack">
        {at && <p>Passage estimé <strong>{at.text}</strong>{at.nextDays > 0 ? " (jour suivant)" : ""}.</p>}
        {status === "late" && <p className="notice notice-warn">{frAtelier.turnaround.late}</p>}
        {status === "late" && <p className="hint">{frAtelier.turnaround.longest}</p>}
        {status === "before-start" && <p className="notice notice-warn">{frAtelier.turnaround.beforeStart}</p>}
      </div>
      {!pointOnly && (
        <div className="field">
          <label>
            <span>Ton plan B</span>
            <textarea value={planB.note} maxLength={PLAN_B_NOTE_MAX} placeholder="Ce que tu fais si le temps, la neige ou la fatigue en décident autrement" onChange={(event) => onChange({ ...planB, note: event.target.value })} />
          </label>
        </div>
      )}
    </section>
  );
}
