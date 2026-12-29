"use client";

import { useEffect, useRef, useState } from "react";

/** Le temps laissé après la dernière frappe avant d'écrire. */
const WAIT_MS = 500;

/**
 * Écrit pendant la frappe et au plus tard quand la page s'en va. Ce qui n'a pas pu s'écrire reste en attente.
 * `combine` réunit une saisie en attente et la suivante.
 */
export function useKeptSave<T>(save: (value: T) => Promise<boolean>, combine: (before: T, next: T) => T) {
  const [kept, setKept] = useState<boolean | null>(null);
  const pending = useRef<{ value: T; timer: number } | null>(null);
  /** Les écritures se suivent : fermer attend celle qui est en route. */
  const writing = useRef(Promise.resolve(true));

  const flush = () => {
    const waiting = pending.current;
    if (!waiting) return writing.current;
    pending.current = null;
    window.clearTimeout(waiting.timer);
    writing.current = writing.current.then(async () => {
      const ok = await save(waiting.value);
      // Une saisie refusée reste à écrire, avec ce que la personne a tapé depuis.
      if (!ok) pending.current = pending.current ? { ...pending.current, value: combine(waiting.value, pending.current.value) } : { value: waiting.value, timer: 0 };
      setKept(ok);
      return ok;
    });
    return writing.current;
  };
  const latest = useRef(flush);
  useEffect(() => {
    latest.current = flush;
  });
  // Le champ peut disparaître ou la page se fermer avant la fin de l'attente.
  useEffect(() => {
    const leave = () => void latest.current();
    const hidden = () => document.visibilityState === "hidden" && leave();
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hidden);
      leave();
    };
  }, []);

  const write = (value: T) => {
    setKept(null);
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = { value: pending.current ? combine(pending.current.value, value) : value, timer: window.setTimeout(() => void latest.current(), WAIT_MS) };
  };

  return { kept, write, flush, forget: () => setKept(null) };
}
