"use client";

import { Icon } from "@/ui/composants/Icon";
import { CHECKPOINT_NAME_MAX } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { DRAFT_MAX, draftDistanceM, nameDraftPoint, removeDraftPoint, type DraftPoint } from "@/features/preparation-sorties/logique/sortie/draw";
import { formatDistance } from "@/shared/trace/format";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";

export function DrawPanel({ points, replaces, error, onChange, onAddCenter, onFinish, onCancel, compact = false, replacesText = frExplorateur.draw.replaces, actionsFirst = false }: {
  points: DraftPoint[];
  /** Vrai quand une trace est déjà affichée : terminer la remplacera. */
  replaces: boolean;
  error: string | null;
  onChange: (points: DraftPoint[]) => void;
  onAddCenter: () => void;
  onFinish: () => void;
  onCancel: () => void;
  /** Ajouter, annuler, compter et terminer sont sur la carte : le panneau ne garde que les points. */
  compact?: boolean;
  replacesText?: string;
  /** « Terminer » et « Abandonner » au-dessus de la liste, qui sinon les repousse hors de vue. */
  actionsFirst?: boolean;
}) {
  const full = points.length >= DRAFT_MAX;
  const actions = (
    <>
      {replaces && <p className="hint">{replacesText}</p>}
      <div className="row">
        {!compact && <button type="button" className="button button-primary" data-tone="valide" onClick={onFinish} disabled={points.length < 2}>Terminer le tracé</button>}
        <button type="button" className="button button-quiet" data-tone="danger" onClick={onCancel}>Abandonner</button>
      </div>
    </>
  );
  return (
    <section aria-labelledby="draw-title" className="stack">
      <h2 id="draw-title">Tracé en cours</h2>
      {error && <p role="alert" className="notice notice-warn">{error}</p>}
      <p className="notice notice-warn">{frExplorateur.draw.straight}</p>
      <p className="hint">{frExplorateur.draw.how}</p>
      {!compact && (
        <div className="row">
          <button type="button" className="button" data-tone="valide" onClick={onAddCenter} disabled={full}><Icon name="plus" /><span>Ajouter le centre de la carte</span></button>
          <button type="button" className="button" data-tone="danger" onClick={() => onChange(points.slice(0, -1))} disabled={!points.length}>Annuler le dernier point</button>
        </div>
      )}
      {full && <p role="status" className="notice">{frExplorateur.draw.full(DRAFT_MAX)}</p>}
      {!compact && (
        <p role="status" className="result">
          {points.length} {points.length > 1 ? "points" : "point"} · en lignes droites <strong data-testid="draft-distance">{formatDistance(draftDistanceM(points))}</strong>
        </p>
      )}
      {actionsFirst && actions}
      {points.length > 0 && (
        <ol className="draw-points" aria-label="Points du tracé">
          {points.map((point, i) => (
            <li key={`${i}-${point.lat}-${point.lon}`}>
              <span aria-hidden="true">{i + 1}</span>
              <div className="field">
                <label>
                  <span className="sr-only">Nom du point {i + 1}</span>
                  <input type="text" value={point.name} maxLength={CHECKPOINT_NAME_MAX} autoComplete="off" placeholder="Nom, si c’est un point de passage" onChange={(event) => onChange(nameDraftPoint(points, i, event.target.value))} />
                </label>
              </div>
              <button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => onChange(removeDraftPoint(points, i))} aria-label={`Retirer le point ${i + 1}`}>Retirer</button>
            </li>
          ))}
        </ol>
      )}
      {!actionsFirst && actions}
    </section>
  );
}
