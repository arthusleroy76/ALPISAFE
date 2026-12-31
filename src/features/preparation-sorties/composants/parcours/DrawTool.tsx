"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { elevateFromRelief } from "@/features/carte/relief/terrain-sampler";
import { DrawPanel } from "@/features/preparation-sorties/composants/trace/DrawPanel";
import { drawingLosses, sameLosses, withElevated } from "@/features/preparation-sorties/logique/parcours/drawing";
import { DRAFT_MAX, draftDistanceM, draftFromGpx, draftToGpx, ELEVATED_NAME, type DraftPoint } from "@/features/preparation-sorties/logique/sortie/draw";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import type { ParsedGpx } from "@/shared/gpx/types";
import { dessinTexts as t } from "@/shared/i18n/fr-dessin";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { providers } from "@/shared/providers";
import { formatDistance } from "@/shared/trace/format";
import { Icon } from "@/ui/composants/Icon";
import { useParcours } from "./PrepContext";

export { drawPlace } from "@/features/preparation-sorties/logique/parcours/drawing";
export { addDraftPoint, DRAWN_FILE, draftFromGpx, draftToGpx } from "@/features/preparation-sorties/logique/sortie/draw";

/** La question posée avant de remplacer un tracé repris ; `null` quand rien ne se perd. */
export function redrawQuestion(outing: SavedOuting): string | null {
  const losses = drawingLosses(outing);
  return losses.length ? t.redraw(losses) : null;
}

/** La liste des points et leurs noms. `compact` : les commandes principales sont dans la barre, sur la carte. */
export function DrawSection({ ref, points, compact, outing, resumed, onChange, onAddCenter, onFinish, onCancel }: {
  ref?: Ref<HTMLDivElement>;
  points: DraftPoint[];
  compact: boolean;
  outing: SavedOuting | null;
  resumed: boolean;
  onChange: (points: DraftPoint[]) => void;
  onAddCenter: () => void;
  onFinish: () => void;
  onCancel: () => void;
}) {
  const losses = resumed && outing ? drawingLosses(outing) : [];
  return (
    <div ref={ref} className="stack" tabIndex={-1}>
      <DrawPanel
        actionsFirst points={points} compact={compact} replaces={!!outing?.main && (!resumed || losses.length > 0)} error={null}
        replacesText={resumed ? t.replacesDrawn(losses) : t.replaces}
        onChange={onChange} onAddCenter={onAddCenter} onFinish={onFinish} onCancel={onCancel}
      />
      <p className="hint">{t.kept}</p>
    </div>
  );
}

/** Sur la carte : le compte, la distance et les trois gestes, à portée du pouce. */
export function DrawBar({ ref, points, onAddCenter, onUndo, onFinish }: {
  ref?: Ref<HTMLDivElement>;
  points: DraftPoint[];
  onAddCenter: () => void;
  onUndo: () => void;
  onFinish: () => void;
}) {
  return (
    <div ref={ref} className="prep-touched prep-draw-bar" role="group" aria-label={t.barLabel} tabIndex={-1}>
      <p role="status">{t.count(points.length)} · <strong data-testid="draft-distance">{formatDistance(draftDistanceM(points))}</strong> {t.straight}</p>
      <button type="button" className="button button-petit" data-tone="valide" aria-label={t.center.name} onClick={onAddCenter} disabled={points.length >= DRAFT_MAX}><Icon name="plus" />{t.center.short}</button>
      <button type="button" className="button button-petit" data-tone="danger" aria-label={t.undo.name} onClick={onUndo} disabled={!points.length}>{t.undo.short}</button>
      <button type="button" className="button button-petit button-primary" data-tone="valide" aria-label={t.finish.name} onClick={onFinish} disabled={points.length < 2}>{t.finish.short}</button>
    </div>
  );
}

/**
 * Sous la trace dessinée : la reprendre, ou lui ajouter les altitudes du relief. `gpx` manque le temps de relire un
 * texte changé : la dernière lecture reste, pour que la zone, son annonce et le focus ne se démontent pas.
 */
export function DrawnTrack({ outing, gpx, onResume }: { outing: SavedOuting; gpx: ParsedGpx | null; onResume: ((points: DraftPoint[]) => void) | null }) {
  const { update, flush } = useParcours();
  /** Ce qui vaut pour une trace ne s'affiche pas sous une autre. */
  const [asked, setAsked] = useState<{ text: string; error: string | null } | null>(null);
  const [kept, setKept] = useState(gpx);
  if (gpx && gpx !== kept) setKept(gpx);
  const shown = gpx ?? kept;
  const text = outing.main!.text;
  const current = asked?.text === text ? asked : null;
  const busy = !!current && current.error === null;
  const elevated = shown?.segments[0]?.name === ELEVATED_NAME;
  const points = shown && !elevated ? draftFromGpx(shown) : null;
  const zone = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const ended = useRef<"added" | "refused" | null>(null);
  // Le bouton a disparu ou s'est désactivé : le clavier va au succès, ou revient au bouton, sauf s'il est parti ailleurs.
  useEffect(() => {
    if (!ended.current || busy || (ended.current === "added" && !elevated)) return;
    const target = ended.current === "added" ? zone.current : button.current;
    ended.current = null;
    if (document.activeElement === document.body || zone.current?.contains(document.activeElement)) target?.focus();
  });

  const elevate = async () => {
    if (!points) return;
    const agreed = drawingLosses(outing);
    if (agreed.length && !window.confirm(t.elevateConfirm(agreed))) return;
    setAsked({ text, error: null });
    const result = await elevateFromRelief(points, providers.terrain);
    if (result.status === "ok") {
      const next = draftToGpx(points, result.elevated);
      let changed = false;
      update((now) => {
        if (now.id !== outing.id) return now;
        changed = !sameLosses(now, agreed);
        return withElevated(now, text, next, agreed);
      });
      ended.current = changed ? "refused" : "added";
      if (changed) setAsked({ text, error: t.elevateChanged });
      void flush();
      return;
    }
    const error = result.status === "incomplete" ? frExplorateur.draw.incomplete(result.missing) : result.status === "too-wide" ? frExplorateur.draw.tooWide : frExplorateur.draw.reliefOff;
    ended.current = "refused";
    setAsked({ text, error });
  };

  return (
    <div ref={zone} className="stack prep-figures" tabIndex={-1}>
      {points && (
        <div className="row">
          <button ref={button} type="button" className="button button-petit" data-tone="valide" onClick={() => void elevate()} disabled={busy || !gpx}>{frExplorateur.draw.elevate}</button>
          {onResume && <button type="button" className="button button-quiet button-petit" data-tone="moyen" onClick={() => onResume(points)} disabled={busy || !gpx}>{t.resume}</button>}
        </div>
      )}
      <div role="status">
        {busy && <p className="hint">{frExplorateur.draw.elevating}</p>}
        {elevated && <p className="notice">{frExplorateur.draw.elevated}</p>}
      </div>
      {current?.error && <p role="alert" className="notice notice-warn">{current.error}</p>}
      {points && <p className="hint">{t.elevateHint}</p>}
    </div>
  );
}
