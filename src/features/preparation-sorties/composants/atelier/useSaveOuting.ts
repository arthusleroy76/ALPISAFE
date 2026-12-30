"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import { mergeOutings, sameValue } from "@/features/preparation-sorties/logique/sortie/merge";
import { SAVED_VERSION, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { changedSince, snapshotOf, type OutingStatus, type Snapshot } from "@/features/preparation-sorties/logique/sortie/status";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { getOuting, useSavedOutings, writeOuting } from "@/features/preparation-sorties/donnees/outing-store";
import type { Outing, OutingState } from "./useOuting";

/** `randomUUID` n'existe que sur une page sécurisée (https ou localhost). */
const newId = () => globalThis.crypto?.randomUUID?.() ?? `sortie-${Date.now()}-${Math.round(Math.random() * 1e9)}`;

export function toSave(track: LoadedTrack, outing: OutingState, id: string, now = new Date()): SavedOuting {
  const { variant } = outing;
  return {
    version: SAVED_VERSION,
    id,
    savedAt: now.toISOString(),
    title: outing.title.trim() || track.gpx.name,
    status: outing.status,
    done: outing.done,
    ...(outing.from && { from: outing.from }),
    ...(outing.editedAt && { editedAt: outing.editedAt }),
    ...(outing.recordedAt && { recordedAt: outing.recordedAt }),
    main: { fileName: track.fileName, text: track.text, demo: track.demo },
    variant: variant ? { fileName: variant.fileName, text: variant.text, demo: variant.demo, prep: variant.prep, rating: variant.rating } : null,
    timing: outing.timing,
    checkpoints: outing.checkpoints,
    tooFar: outing.tooFar,
    planB: outing.planB,
    rating: outing.rating,
    details: outing.details,
    checklist: outing.checklist,
    pack: outing.pack,
    huts: outing.huts,
    nights: outing.nights,
    dayStarts: outing.dayStarts,
    prep: outing.prep,
  };
}

/**
 * L'état d'enregistrement est partagé entre l'en-tête et la section « Garder la sortie » : un seul envoi à la fois,
 * et la même version de référence pour dire si des changements restent à enregistrer.
 */
type Shared = {
  phase: "idle" | "saving" | "failed";
  failedFor: string | null;
  baseline: { id: string; opened: number; snapshot: Snapshot } | null;
  /** Ce qu'un autre écran a fait à la sortie ouverte : valable tant qu'elle reste à l'écran. */
  elsewhere: { opened: number; kind: "deleted" | "track" } | null;
};
let shared: Shared = { phase: "idle", failedFor: null, baseline: null, elsewhere: null };
const listeners = new Set<() => void>();
const change = (next: Partial<Shared>) => {
  shared = { ...shared, ...next };
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const read = () => shared;

/** Ce qu'un enregistrement peut changer en même temps : l'état et la date, pour le report. */
export type SavePatch = { status?: OutingStatus; date?: string };

const hours = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });
const clock = (at: Date) => hours.format(at).replace(":", " h ");
/** « à 14 h 02 », ou « le 17 décembre à 14 h 02 » quand ce n'était pas aujourd'hui. */
export function whenSaved(savedAt: string, now = new Date()): string {
  const at = new Date(savedAt);
  return at.toDateString() === now.toDateString() ? `à ${clock(at)}` : `le ${day.format(at)} à ${clock(at)}`;
}

const trackTexts = (outing: SavedOuting) => [outing.main?.text ?? null, outing.variant?.text ?? null];
const content = (outing: SavedOuting) => ({ ...outing, savedAt: "", editedAt: undefined, recordedAt: undefined });

/**
 * Ce que l'écran reprend de la version gardée, sans perdre ce qui a été saisi depuis `before`. Un tracé changé ailleurs
 * ne se recharge pas ici : l'écran garde le sien et ses points, et la fusion laissera à la version gardée les siens.
 */
function adopt(track: LoadedTrack, now: OutingState, before: SavedOuting, stored: SavedOuting): Partial<OutingState> {
  const merged = mergeOutings(before, toSave(track, now, before.id), stored, stored.savedAt);
  const { title, status, done, timing, rating, details, checklist, pack, huts, prep } = merged;
  const fields = { title, status, done, timing, rating, details, checklist, pack, huts, prep };
  if (!sameValue(trackTexts(merged), [track.text, now.variant?.text ?? null])) {
    const { main, variant, checkpoints, tooFar, nights, dayStarts } = before;
    const planB = { ...stored.planB, checkpoint: before.planB.checkpoint };
    return { ...fields, planB: { ...merged.planB, checkpoint: now.planB.checkpoint }, base: { ...stored, main, variant, checkpoints, tooFar, nights, dayStarts, planB } };
  }
  const { planB, checkpoints, tooFar, nights, dayStarts } = merged;
  const variant = merged.variant && now.variant ? { ...now.variant, ...merged.variant } : null;
  return { ...fields, planB, checkpoints, tooFar, nights, dayStarts, variant, base: stored };
}

function noticeTrack(opened: number, screen: SavedOuting, stored: SavedOuting) {
  if (!sameValue(trackTexts(screen), trackTexts(stored))) change({ elsewhere: { opened, kind: "track" } });
}

/** La sortie ouverte n'est plus gardée : l'écran reste, et l'enregistrer de nouveau en crée une autre. */
function forget(outing: Outing) {
  change({ baseline: null, elsewhere: { opened: outing.opened, kind: "deleted" } });
  outing.update({ savedId: null, base: null });
}

/** À l'ouverture et au retour sur la page : sans changement en attente, la version gardée remplace celle à l'écran. */
export function useReread(track: LoadedTrack, outing: Outing) {
  const latest = useRef({ track, outing });
  useEffect(() => {
    latest.current = { track, outing };
  });
  const { savedId, opened } = outing;
  useEffect(() => {
    if (!savedId) return;
    let cancelled = false;
    const reread = async () => {
      const { track, outing } = latest.current;
      const { base } = outing;
      if (!base || shared.phase === "saving") return;
      const before = toSave(track, outing, savedId);
      const pending = () => shared.baseline?.id === savedId && changedSince(shared.baseline.snapshot, snapshotOf(toSave(latest.current.track, latest.current.outing, savedId)));
      if (pending()) return;
      let stored: SavedOuting | null;
      try {
        stored = await getOuting(savedId);
      } catch (error) {
        console.warn("Sortie illisible", error);
        return;
      }
      if (cancelled || pending()) return;
      if (!stored) return forget(outing);
      if (sameValue(content(base), content(stored))) return;
      change({ baseline: { id: savedId, opened, snapshot: snapshotOf(stored) } });
      noticeTrack(opened, before, stored);
      outing.update((now) => adopt(track, now, before, stored));
    };
    void reread();
    const visible = () => void (document.visibilityState === "visible" && reread());
    document.addEventListener("visibilitychange", visible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", visible);
    };
  }, [savedId, opened]);
}

export function useSaveOuting(track: LoadedTrack, outing: Outing) {
  const { phase, failedFor, baseline, elsewhere } = useSyncExternalStore(subscribe, read, read);
  const { outings } = useSavedOutings();
  const { savedId, opened } = outing;
  const current = snapshotOf(toSave(track, outing, savedId ?? ""));
  // Une sortie ouverte (ou enregistrée ailleurs) sert de référence telle qu'elle apparaît à l'écran.
  useEffect(() => {
    if (savedId && (shared.baseline?.id !== savedId || shared.baseline.opened !== opened)) change({ baseline: { id: savedId, opened, snapshot: current } });
  });
  const changed = !!savedId && baseline?.id === savedId && changedSince(baseline.snapshot, current);
  const savedAt = outings.find((item) => item.id === savedId)?.savedAt;

  const label = phase === "saving" ? frAtelier.outingHeader.saving
    : !savedId ? frAtelier.outingHeader.never
    : changed ? frAtelier.outingHeader.unsaved
    : savedAt ? frAtelier.outingHeader.savedAt(whenSaved(savedAt)) : frAtelier.outingHeader.savedNoTime;
  const failed = phase === "failed" && failedFor === savedId;

  /** Enregistre sur l'appareil, puis seulement après applique `patch` à l'écran. `null` : rien à annoncer. */
  const save = async (patch: SavePatch = {}): Promise<boolean | null> => {
    if (shared.phase === "saving") return null;
    change({ phase: "saving", failedFor: null, elsewhere: null });
    try {
      const details = patch.date === undefined ? outing.details : { ...outing.details, date: patch.date };
      const sent = toSave(track, outing, savedId ?? newId());
      const recordedAt = new Date().toISOString();
      const next = toSave(track, { ...outing, details, status: patch.status ?? outing.status, recordedAt }, sent.id);
      const written = await writeOuting(next, savedId ? outing.base : null);
      if (!written) {
        change({ phase: "idle" });
        forget(outing);
        return null;
      }
      change({ phase: "idle", baseline: { id: next.id, opened, snapshot: snapshotOf(written) } });
      noticeTrack(opened, next, written);
      outing.update((now) => ({
        savedId: next.id,
        recordedAt,
        ...(sameValue(content(next), content(written))
          ? { base: written, status: next.status, details: patch.date === undefined ? now.details : { ...now.details, date: patch.date } }
          : adopt(track, now, sent, written)),
      }));
      return true;
    } catch (error) {
      console.warn("Enregistrement impossible", error);
      change({ phase: "failed", failedFor: savedId });
      return false;
    }
  };
  const notice = elsewhere?.opened !== opened ? null : elsewhere.kind === "deleted" ? frAtelier.outingHeader.deletedElsewhere : frAtelier.outingHeader.trackElsewhere;
  return { save, saving: phase === "saving", label, failed, changed, notice };
}
