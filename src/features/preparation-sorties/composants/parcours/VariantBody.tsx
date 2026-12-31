"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { VariantSection } from "@/features/preparation-sorties/composants/atelier/VariantSection";
import { nightNames, swapBlocked, swapVariant, variantHasWork } from "@/features/preparation-sorties/logique/parcours/variant";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { TrackRating } from "@/features/preparation-sorties/logique/sortie/rating";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { makeGpxWorker } from "@/shared/gpx/gpx-worker";
import { readGpxOffThread } from "@/shared/gpx/off-thread";
import { GPX_LIMITS, GpxError } from "@/shared/gpx/parse";
import type { ParsedGpx } from "@/shared/gpx/types";
import { fr } from "@/shared/i18n/fr";
import { variantTexts as t } from "@/shared/i18n/fr-variante";
import { providers } from "@/shared/providers";
import { useParcours } from "./PrepContext";
import { useTrackRead } from "./useTrack";

/** Le bloc « Variante » ouvert. `main` à `null` sans `mainFailed` : la trace principale n'est pas encore lue. */
export default function VariantBody({ outing, main, mainFailed }: { outing: SavedOuting; main: ParsedGpx | null; mainFailed: boolean }) {
  const { update, flush } = useParcours();
  const { variant } = outing;
  const { track: gpx, failed } = useTrackRead(variant?.text ?? null);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const zone = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);

  const change = (edit: (now: SavedOuting) => SavedOuting) => {
    update(edit);
    void flush();
  };

  const onFile = async (file: File) => {
    setSaid("");
    if (file.size > GPX_LIMITS.maxBytes) return setError(fr.gpxErrors["too-large"]);
    setError(null);
    let text: string;
    let read: ParsedGpx;
    try {
      text = await file.text();
      read = await readGpxOffThread(text, makeGpxWorker);
    } catch (found) {
      return setError(found instanceof GpxError ? fr.gpxErrors[found.code] : fr.gpxUnreadable);
    }
    let now: SavedOuting | null = null;
    update((current) => (now = current));
    const latest = now as SavedOuting | null;
    if (latest?.id !== outing.id || latest.main?.text !== outing.main?.text) return setError(t.changed);
    if (latest.variant && variantHasWork(latest.variant) && !window.confirm(t.replaceConfirm)) return;
    flushSync(() => {
      change((current) => (current.id === outing.id ? { ...current, variant: { fileName: file.name, text } } : current));
      setSaid(t.posed(read.name || file.name));
    });
    // Le bloc se relit et le champ de fichier disparaît un instant : le clavier va à l'annonce.
    status.current?.focus();
  };

  // À la frappe : l'enregistrement différé suffit.
  const onRating = (rating: TrackRating) => update((now) => (now.variant ? { ...now, variant: { ...now.variant, rating } } : now));

  const onSwap = () => {
    if (!main || !gpx || !variant) return;
    const nights = nightNames(outing);
    if (nights.length && !window.confirm(t.swapNights(nights))) return;
    flushSync(() => {
      change((now) => (now.main?.text === outing.main?.text && now.variant?.text === variant.text ? swapVariant(now, main, gpx) : now));
      setError(null);
      setSaid(t.swapped(gpx.name || variant.fileName));
    });
    // La variante se relit : le bouton disparaît un instant, le clavier va à l'annonce.
    status.current?.focus();
  };

  const onRemove = () => {
    if (!variant || (variantHasWork(variant) && !window.confirm(t.removeConfirm))) return;
    flushSync(() => {
      change((now) => ({ ...now, variant: null }));
      setError(null);
      setSaid(t.removed);
    });
    zone.current?.querySelector<HTMLInputElement>('input[type="file"]')?.focus();
  };

  const reading = !!variant && !gpx && !failed;
  return (
    <div ref={zone} className="stack">
      <p ref={status} role="status" tabIndex={-1} className={said ? "hint" : "sr-only"}>{said}</p>
      {mainFailed && <p role="alert" className="notice notice-warn">{t.mainUnreadable}</p>}
      {failed && <p role="alert" className="notice notice-warn">{t.unreadable(variant!.fileName)}</p>}
      {reading && <p role="status" className="hint">{t.reading}</p>}
      {main && !reading && (
        <VariantSection
          main={{ gpx: main, rating: outing.rating, checkpoints: outing.checkpoints, turn: { checkpoint: outing.planB.checkpoint, limit: outing.planB.limit } }}
          variant={variant && gpx ? { ...variant, gpx } : null}
          error={error} timing={outing.timing} severalDays={(parseDays(outing.details.days) ?? 1) > 1}
          onFile={(file) => void onFile(file)} onRating={onRating} onSwap={onSwap} onRemove={onRemove}
          embedded={{ intro: `${t.intro}${providers.accounts.enabled ? t.introAccount : ""}${t.introMain}`, swapHint: t.swapHint, swapBlocked: swapBlocked(outing) ? t.swapBlocked : null }}
        />
      )}
      {(failed || (mainFailed && variant)) && (
        <button type="button" className="button button-quiet" data-tone="danger" onClick={onRemove}>{t.remove}</button>
      )}
    </div>
  );
}
