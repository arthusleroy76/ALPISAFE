"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { LoadedTrack } from "@/components/map/GpxPanel";
import { SAVED_VERSION, type SavedOuting } from "@/domain/outing/saved";
import { changedSince, snapshotOf, type OutingStatus, type Snapshot } from "@/domain/outing/status";
import { fr } from "@/i18n/fr";
import { putOuting, useSavedOutings } from "@/lib/outing-store";
import type { Outing } from "./useOuting";

/** `randomUUID` n'existe que sur une page sécurisée (https ou localhost). */
const newId = () => globalThis.crypto?.randomUUID?.() ?? `sortie-${Date.now()}-${Math.round(Math.random() * 1e9)}`;

export function toSave(track: LoadedTrack, outing: Outing, id: string, now = new Date()): SavedOuting {
  const { variant } = outing;
  return {
    version: SAVED_VERSION,
    id,
    savedAt: now.toISOString(),
    title: outing.title.trim() || track.gpx.name,
    status: outing.status,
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
type Shared = { phase: "idle" | "saving" | "failed"; failedFor: string | null; baseline: { id: string; snapshot: Snapshot } | null };
let shared: Shared = { phase: "idle", failedFor: null, baseline: null };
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

export function useSaveOuting(track: LoadedTrack, outing: Outing) {
  const { phase, failedFor, baseline } = useSyncExternalStore(subscribe, read, read);
  const { outings } = useSavedOutings();
  const { savedId } = outing;
  const current = snapshotOf(toSave(track, outing, savedId ?? ""));
  // Une sortie ouverte (ou enregistrée ailleurs) sert de référence telle qu'elle apparaît à l'écran.
  useEffect(() => {
    if (savedId && shared.baseline?.id !== savedId) change({ baseline: { id: savedId, snapshot: current } });
  });
  const changed = !!savedId && baseline?.id === savedId && changedSince(baseline.snapshot, current);
  const savedAt = outings.find((item) => item.id === savedId)?.savedAt;

  const label = phase === "saving" ? fr.outingHeader.saving
    : !savedId ? fr.outingHeader.never
    : changed ? fr.outingHeader.unsaved
    : savedAt ? fr.outingHeader.savedAt(whenSaved(savedAt)) : fr.outingHeader.savedNoTime;
  const failed = phase === "failed" && failedFor === savedId;

  /** Enregistre sur l'appareil, puis seulement après applique `patch` à l'écran. `null` : un envoi était déjà en cours. */
  const save = async (patch: SavePatch = {}): Promise<boolean | null> => {
    if (shared.phase === "saving") return null;
    change({ phase: "saving", failedFor: null });
    try {
      const details = patch.date === undefined ? outing.details : { ...outing.details, date: patch.date };
      const next = toSave(track, { ...outing, details, status: patch.status ?? outing.status }, savedId ?? newId());
      await putOuting(next);
      change({ phase: "idle", baseline: { id: next.id, snapshot: snapshotOf(next) } });
      outing.update((now) => ({ savedId: next.id, status: next.status, details: patch.date === undefined ? now.details : { ...now.details, date: patch.date } }));
      return true;
    } catch (error) {
      console.warn("Enregistrement impossible", error);
      change({ phase: "failed", failedFor: savedId });
      return false;
    }
  };
  return { save, saving: phase === "saving", label, failed, changed };
}
