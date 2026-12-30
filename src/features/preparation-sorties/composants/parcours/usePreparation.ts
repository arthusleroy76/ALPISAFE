"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { newDraft, openInPrep, withPlace } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { stopFollow } from "@/features/alertes/donnees/follow-store";
import { deleteOuting, getOuting, newOutingId, writeOuting } from "@/features/preparation-sorties/donnees/outing-store";
import { createSaver } from "./saver";

const DELAY_MS = 500;
/** Partagée par toutes les pages du parcours : passer de l'une à l'autre ne relit jamais une version dépassée. */
const saver = createSaver(writeOuting, deleteOuting, getOuting);

export type PreparationStatus = "loading" | "new" | "ready" | "missing" | "error";
type Held = { id: string | null; status: PreparationStatus; outing: SavedOuting | null; savedAt: string | null; deleted: boolean };

const fresh = (id: string | null): Held => ({ id, status: id ? "loading" : "new", outing: null, savedAt: null, deleted: false });

/** La préparation ouverte, gardée en mémoire et enregistrée sur l'appareil toute seule. `id` : le `?sortie=` de l'adresse. */
export function usePreparation(id: string | null) {
  const [held, setHeld] = useState<Held>(() => fresh(id));
  const [writing, setWriting] = useState(0);
  const [failed, setFailed] = useState(false);
  const current = useRef<SavedOuting | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // L'adresse a changé : on garde la sortie à l'écran si c'est la sienne (brouillon qui vient de naître).
  if (held.id !== id) setHeld(held.outing && held.outing.id === id ? { ...held, id } : fresh(id));

  /** Met à l'écran la version tenue par la file : fusionnée, relue, ou disparue. */
  const show = useCallback((shown: string) => {
    const found = saver.view(shown);
    const outing = found ? openInPrep(found) : null;
    const pending = saver.pending(shown);
    current.current = outing;
    setHeld((now) => ({
      id: now.id,
      outing,
      status: outing ? "ready" : "missing",
      deleted: saver.isGone(shown),
      savedAt: !pending ? (found?.savedAt ?? null) : now.outing?.id === shown ? now.savedAt : null,
    }));
  }, []);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    setWriting((n) => n + 1);
    const result = await saver.flush();
    setWriting((n) => n - 1);
    setFailed(result.failed);
    if (current.current) show(current.current.id);
    return !result.failed;
  }, [show]);

  const reread = useCallback(async () => {
    const shown = current.current?.id;
    if (!shown) return;
    try {
      await saver.reload(shown);
    } catch (error) {
      console.warn("Sortie illisible", error);
      return;
    }
    if (current.current?.id === shown) show(shown);
  }, [show]);

  useEffect(() => {
    if (!id) {
      current.current = null;
      return;
    }
    // Aussi au retour sur une page que Next gardait en mémoire : la sortie a pu changer depuis.
    const opened = current.current?.id === id;
    if (!opened) current.current = null;
    let cancelled = false;
    saver.reload(id).then(
      () => {
        if (cancelled) return;
        if (!opened) setFailed(!!saver.pending(id));
        show(id);
      },
      (error) => {
        if (cancelled) return;
        console.warn("Sortie illisible", error);
        if (!opened) setHeld({ ...fresh(id), status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [id, show]);

  useEffect(() => {
    const leave = () => void flush();
    const changed = () => (document.visibilityState === "hidden" ? leave() : void flush().then(reread));
    document.addEventListener("visibilitychange", changed);
    addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", changed);
      removeEventListener("pagehide", leave);
      leave();
    };
  }, [flush, reread]);

  const keep = useCallback((next: SavedOuting, now = false) => {
    const stamped = { ...next, savedAt: new Date().toISOString() };
    current.current = stamped;
    saver.stage(stamped);
    setHeld((now) => ({ ...now, status: "ready", outing: stamped }));
    clearTimeout(timer.current);
    // Sans réseau, changer de page recharge tout : une écriture encore en attente serait perdue.
    if (!now && navigator.onLine) timer.current = setTimeout(() => void flush(), DELAY_MS);
    else void flush();
  }, [flush]);

  /** Sans effet tant qu'aucune sortie n'est ouverte, ou quand `change` rend la même. */
  const update = useCallback((change: (outing: SavedOuting) => SavedOuting) => {
    const now = current.current;
    if (!now) return;
    const next = change(now);
    if (next !== now) keep(next);
  }, [keep]);

  /** Choisit le lieu ; le premier choix crée le brouillon. Rend son identifiant, pour l'adresse. */
  const choose = useCallback((place: PrepPlace): string | null => {
    if (id && !current.current && held.status === "loading") return null;
    const next = current.current ? withPlace(current.current, place) : newDraft(place, new Date(), newOutingId());
    // Un brouillon qui naît s'écrit tout de suite : son adresse change aussitôt, et doit mener à lui après un rechargement.
    keep(next, !current.current);
    return next.id;
  }, [id, held.status, keep]);

  /** `false` : la suppression a échoué, la sortie reste à l'écran. */
  const remove = useCallback(async () => {
    const doomed = current.current;
    if (!doomed) return false;
    clearTimeout(timer.current);
    try {
      await saver.remove(doomed.id);
    } catch (error) {
      console.warn("Suppression impossible", error);
      return false;
    }
    stopFollow(doomed.id);
    current.current = null;
    setHeld((now) => ({ ...now, status: "new", outing: null, savedAt: null }));
    return true;
  }, []);

  return { status: held.status, deleted: held.deleted, outing: held.outing, savedAt: held.savedAt, saving: writing > 0, failed, update, choose, flush, remove };
}

export type Preparation = ReturnType<typeof usePreparation>;
