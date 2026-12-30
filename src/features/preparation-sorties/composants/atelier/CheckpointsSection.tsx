"use client";

import { useState } from "react";
import { Icon } from "@/ui/composants/Icon";
import { CHECKPOINT_NAME_MAX, NEAR_TRACK_M, type RoadbookRow } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { durationRange, formatDuration, parseAmount, passageRange } from "@/features/preparation-sorties/logique/sortie/schedule";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { indexAtDistance, type ProfileSample } from "@/shared/trace/profile";

const km = (meters: number) => (meters / 1000).toFixed(1).replace(".", ",");
const climb = (ascent: number | null, descent: number | null) => (ascent === null || descent === null ? null : `+${formatElevation(ascent)} / −${formatElevation(descent)}`);

function When({ low, high, start }: { low: number | null; high: number | null; start: string }) {
  if (high === null) return null;
  const at = passageRange(start, low ?? high, high);
  if (at) return <span className="when">{at.text}{at.nextDays > 0 ? " (jour suivant)" : ""}</span>;
  if (high <= 0) return null;
  const one = formatDuration(low ?? high) === formatDuration(high);
  return <span className="when">{one ? `après ${formatDuration(high)}` : `${durationRange(low ?? high, high)} après le départ`}</span>;
}

export function CheckpointsSection({ samples, rows, tooFar, start, cursor, onCursor, onAdd, onRemove }: {
  samples: ProfileSample[];
  rows: RoadbookRow[];
  tooFar: number;
  start: string;
  cursor: number | null;
  /** Absent : il n'y a ni carte ni profil à côté, les noms ne sont pas des boutons. */
  onCursor?: (index: number) => void;
  onAdd: (index: number, name: string) => void;
  onRemove: (id: string) => void;
}) {
  const [name, setName] = useState("");
  // Le kilomètre saisi vaut jusqu'à ce qu'un autre point soit choisi sur le profil ou la carte.
  const [typed, setTyped] = useState<{ value: string; cursor: number | null } | null>(null);
  const total = samples.at(-1)?.d ?? 0;
  const value = typed && typed.cursor === cursor ? typed.value : cursor === null ? "" : km(samples[cursor].d);
  const kilometre = parseAmount(value, [0, total / 1000 + 0.05]);
  const wrong = value.trim() !== "" && kilometre === null;

  return (
    <section aria-labelledby="checkpoints-title" className="stack">
      <h2 id="checkpoints-title">Points de passage</h2>
      <ol className="roadbook" aria-label="Points de passage">
        {rows.map((row) => (
          <li key={row.key}>
            <div className="roadbook-head">
              {onCursor ? <button type="button" className="button button-quiet button-petit roadbook-name" onClick={() => onCursor(row.index)}>{row.name}</button> : <strong>{row.name}</strong>}
              <When low={row.minutesLow} high={row.minutes} start={start} />
            </div>
            <p className="roadbook-data">km {km(row.distanceM)} · {row.ele === null ? "altitude absente" : formatElevation(row.ele)}{climb(row.ascentM, row.descentM) && row.leg ? ` · ${climb(row.ascentM, row.descentM)} depuis le départ` : ""}</p>
            {row.leg && (
              <p className="hint">Étape : {[formatDistance(row.leg.distanceM), climb(row.leg.ascentM, row.leg.descentM), row.leg.minutes === null ? null : durationRange(row.leg.minutesLow ?? row.leg.minutes, row.leg.minutes)].filter(Boolean).join(" · ")}</p>
            )}
            {row.checkpoints.length > 0 && (
              <div className="row">
                {row.checkpoints.map((point) => (
                  <button key={point.id} type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => onRemove(point.id)} aria-label={`Retirer ${point.name}`}>Retirer{row.checkpoints.length > 1 ? ` « ${point.name} »` : ""}</button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>
      {tooFar > 0 && (
        <p className="hint">{tooFar === 1 ? "1 repère du fichier" : `${tooFar} repères du fichier`} à plus de {NEAR_TRACK_M} m de la trace : {tooFar === 1 ? "il reste" : "ils restent"} sur la carte, sans heure de passage.</p>
      )}
      <form
        className="stack add-point"
        onSubmit={(event) => {
          event.preventDefault();
          if (kilometre === null) return;
          onAdd(indexAtDistance(samples, kilometre * 1000), name);
          setName("");
          setTyped(null);
        }}
      >
        <div className="fields">
          <div className="field"><label><span>Nom du point</span><input type="text" value={name} maxLength={CHECKPOINT_NAME_MAX} onChange={(event) => setName(event.target.value)} /></label></div>
          <div className="field">
            <label>
              <span>Au kilomètre</span>
              <input type="text" inputMode="decimal" autoComplete="off" value={value} aria-invalid={wrong} aria-describedby="km-help" onChange={(event) => setTyped({ value: event.target.value, cursor })} />
            </label>
          </div>
        </div>
        <p id="km-help" className={wrong ? "field-error" : "hint"} role={wrong ? "alert" : undefined}>
          {wrong ? `Entre 0 et ${km(total)}.` : onCursor ? "Tape un kilomètre, ou choisis un endroit sur la trace ou le profil." : "Tape un kilomètre de la trace."}
        </p>
        <button type="submit" className="button" data-tone="valide" disabled={kilometre === null}><Icon name="plus" /><span>Ajouter ce point</span></button>
      </form>
    </section>
  );
}
