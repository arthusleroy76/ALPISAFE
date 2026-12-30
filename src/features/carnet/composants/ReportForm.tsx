"use client";

import { useState } from "react";
import { compareTimes, type TimeField } from "@/features/carnet/logique/compte-rendu";
import { mergeReport, withReport } from "@/features/carnet/logique/gestes";
import { DECIDED, REPORT_TEXT_MAX, type Report, type ReportTime } from "@/features/preparation-sorties/logique/sortie/report";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCompteRendu as t } from "@/shared/i18n/fr-compte-rendu";
import { useKeptSave } from "./useKeptSave";

type Props = { outing: SavedOuting; save: (patch: Report) => Promise<boolean>; onClose: () => void };
type TextKey = "snow" | "terrain" | "weather" | "incident" | "remember";

function Time({ field, onTime }: { field: TimeField; onTime: (time: ReportTime) => void }) {
  const time = (clock: string, nextDay: boolean): ReportTime => ({ clock, ...(nextDay && { nextDay }), ...(field.name && { name: field.name }) });
  return (
    <div className="carnet-time">
      <div className="field">
        <label>
          <span>{field.label}</span>
          <input type="time" value={field.clock} onChange={(event) => onTime(time(event.target.value, field.nextDay))} />
        </label>
      </div>
      {field.needsNextDay && (
        <label className="carnet-next-day">
          <input type="checkbox" checked={field.nextDay} onChange={(event) => onTime(time(field.clock, event.target.checked))} />
          <span>{t.nextDay(field.label)}</span>
        </label>
      )}
      {[field.estimated, field.gap, field.note].map((line) => line && <p key={line} className="hint">{line}</p>)}
    </div>
  );
}

export default function ReportForm({ outing, save, onClose }: Props) {
  /** Ce que cet écran a changé : le reste vient de la sortie relue, où un autre écran a pu écrire. */
  const [edits, setEdits] = useState<Report>({});
  const { kept, write, flush } = useKeptSave<Report>(save, mergeReport);
  const report = mergeReport(outing.done?.report ?? {}, edits);
  const { why, notes, fields } = compareTimes(withReport(outing, edits));
  const change = (patch: Report) => {
    setEdits((current) => mergeReport(current, patch));
    write(patch);
  };
  // Rien ne se ferme tant que la saisie n'est pas gardée.
  const close = async () => {
    if (await flush()) onClose();
  };
  const text = (key: TextKey, hint?: string) => (
    <div className="field">
      <label>
        <span>{t[key]}</span>
        <textarea rows={2} maxLength={REPORT_TEXT_MAX} value={report[key] ?? ""} aria-describedby={hint ? `${outing.id}-${key}` : undefined}
          onChange={(event) => change({ [key]: event.target.value })} />
      </label>
      {hint && <p id={`${outing.id}-${key}`} className="hint">{hint}</p>}
    </div>
  );

  return (
    <div role="group" aria-label={t.title(outing.title)} onBlur={() => void flush()}>
      <p className="hint">{t.optional}</p>
      {why && <p className="hint">{why}</p>}
      {notes.map((note) => <p key={note} className="hint">{note}</p>)}
      <div className="carnet-times">
        <div className="carnet-time">
          <div className="field">
            <label>
              <span>{t.start}</span>
              <input type="time" autoFocus value={report.start ?? ""} onChange={(event) => change({ start: event.target.value })} />
            </label>
          </div>
        </div>
        {fields.map((field) => <Time key={field.key} field={field} onTime={(time) => change({ times: { [field.key]: time } })} />)}
      </div>
      {text("snow")}
      {text("terrain")}
      {text("weather")}
      {text("incident", t.noNames)}
      <p className="hint">{t.serac.text} <a href={t.serac.url} target="_blank" rel="noreferrer">{t.serac.link}</a></p>
      <div className="field">
        <label>
          <span>{t.decided}</span>
          <select value={report.decided ?? ""} onChange={(event) => change({ decided: DECIDED.find((choice) => choice === event.target.value) })}>
            {(["", ...DECIDED] as const).map((choice) => <option key={choice} value={choice}>{t.choices[choice]}</option>)}
          </select>
        </label>
      </div>
      {text("remember")}
      <button type="button" className="button" data-tone="valide" onClick={() => void close()}>{t.close}</button>
      <p role="status" className={kept ? "hint" : "sr-only"}>{kept ? t.kept : ""}</p>
      {kept === false && <p role="alert" className="notice notice-warn">{t.failed}</p>}
    </div>
  );
}
