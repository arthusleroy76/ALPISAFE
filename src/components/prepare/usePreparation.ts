"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SavedOuting } from "@/domain/outing/saved";
import { newDraft, openInPrep, withPlace } from "@/domain/prepare/draft";
import type { PrepPlace } from "@/domain/prepare/prep";
import { stopFollow } from "@/lib/follow-store";
import { deleteOuting, getOuting, putOuting, wasDeleted } from "@/lib/outing-store";
import { createSaver } from "./saver";

const DELAY_MS = 500;
/** Partagée par toutes les pages du parcours : passer de l'une à l'autre ne relit jamais une version dépassée. */
const saver = createSaver((outing) => (wasDeleted(outing.id) ? Promise.resolve() : putOuting(outing)), deleteOuting);

/** `randomUUID` n'existe que sur une page sécurisée (https ou localhost). */
const newId = () => globalThis.crypto?.randomUUID?.() ?? `sortie-${Date.now()}-${Math.round(Math.random() * 1e9)}`;

export type PreparationStatus = "loading" | "new" | "ready" | "missing" | "error";
type Held = { id: string | null; status: PreparationStatus; outing: SavedOuting | null; savedAt: string | null };

const fresh = (id: string | null): Held => ({ id, status: id ? "loading" : "new", outing: null, savedAt: null });

/** La préparation ouverte, gardée en mémoire et enregistrée sur l'appareil toute seule. `id` : le `?sortie=` de l'adresse. */
export function usePreparation(id: string | null) {
  const [held, setHeld] = useState<Held>(() => fresh(id));
  const [writing, setWriting] = useState(0);
  const [failed, setFailed] = useState(false);
  const current = useRef<SavedOuting | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // L'adresse a changé : on garde la sortie à l'écran si c'est la sienne (brouillon qui vient de naître).
  if (held.id !== id) setHeld(held.outing && held.outing.id === id ? { ...held, id } : fresh(id));

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    setWriting((n) => n + 1);
    const result = await saver.flush();
    setWriting((n) => n - 1);
    setFailed(result.failed);
    const written = result.written.find((outing) => outing.id === current.current?.id);
    if (written) setHeld((now) => (now.outing?.id === written.id ? { ...now, savedAt: written.savedAt } : now));
  }, []);

  useEffect(() => {
    if (!id) {
      current.current = null;
      return;
    }
    if (current.current?.id === id) return;
    current.current = null;
    let cancelled = false;
    const pending = saver.pending(id);
    (pending ? Promise.resolve(pending) : getOuting(id)).then(
      (found) => {
        if (cancelled) return;
        current.current = found && openInPrep(found);
        setFailed(!!pending);
        setHeld({ id, status: found ? "ready" : "missing", outing: current.current, savedAt: found && !pending ? found.savedAt : null });
      },
      (error) => {
        if (cancelled) return;
        console.warn("Sortie illisible", error);
        setHeld({ id, status: "error", outing: null, savedAt: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    const leave = () => void flush();
    const hidden = () => document.visibilityState === "hidden" && leave();
    document.addEventListener("visibilitychange", hidden);
    addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      removeEventListener("pagehide", leave);
      leave();
    };
  }, [flush]);

  const keep = useCallback((next: SavedOuting) => {
    const stamped = { ...next, savedAt: new Date().toISOString() };
    current.current = stamped;
    saver.stage(stamped);
    setHeld((now) => ({ ...now, status: "ready", outing: stamped }));
    clearTimeout(timer.current);
    // Sans réseau, changer de page recharge tout : une écriture encore en attente serait perdue.
    if (navigator.onLine) timer.current = setTimeout(() => void flush(), DELAY_MS);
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
    const next = current.current ? withPlace(current.current, place) : newDraft(place, new Date(), newId());
    keep(next);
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

  return { status: held.status, outing: held.outing, savedAt: held.savedAt, saving: writing > 0, failed, update, choose, flush, remove };
}

export type Preparation = ReturnType<typeof usePreparation>;
