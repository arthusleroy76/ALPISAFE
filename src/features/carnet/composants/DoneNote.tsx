"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { NOTE_MAX } from "@/features/preparation-sorties/logique/parcours/prep";
import { frCarnet as t } from "@/shared/i18n/fr-carnet";

/** Le temps laissé après la dernière frappe avant d'écrire. */
const WAIT_MS = 500;

/** La note d'une sortie faite : gardée pendant qu'on l'écrit, et au plus tard en quittant le champ. */
export function DoneNote({ title, note, save }: { title: string; note: string; save: (note: string) => Promise<boolean> }) {
  /** `null` : le champ est fermé. */
  const [draft, setDraft] = useState<string | null>(null);
  const [kept, setKept] = useState<boolean | null>(null);
  const pending = useRef<{ text: string; timer: number } | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  /** Les écritures se suivent : fermer attend celle qui est en route. */
  const writing = useRef(Promise.resolve(true));

  const flush = () => {
    const waiting = pending.current;
    if (!waiting) return writing.current;
    pending.current = null;
    window.clearTimeout(waiting.timer);
    writing.current = writing.current.then(async () => {
      const ok = await save(waiting.text);
      // Un texte refusé reste à écrire, sauf si la personne a tapé depuis.
      if (!ok) pending.current ??= { text: waiting.text, timer: 0 };
      setKept(ok);
      return ok;
    });
    return writing.current;
  };
  const latest = useRef(flush);
  useEffect(() => {
    latest.current = flush;
  });
  // La ligne peut disparaître ou la page se fermer avant la fin de l'attente.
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

  const write = (text: string) => {
    setDraft(text);
    setKept(null);
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = { text, timer: window.setTimeout(() => void latest.current(), WAIT_MS) };
  };
  const close = async () => {
    // Rien ne se ferme tant que le texte n'est pas gardé.
    if (!(await flush())) return;
    flushSync(() => setDraft(null));
    toggle.current?.focus();
  };
  const shown = draft ?? note;

  return (
    <div className="carnet-note">
      {draft === null ? (
        <>
          {shown && <p className="carnet-note-text">{shown}</p>}
          <button ref={toggle} type="button" className="button button-quiet" aria-label={t.answer(note ? t.editNote : t.note, title)}
            onClick={() => { setKept(null); setDraft(note); }}>{note ? t.editNote : t.note}</button>
        </>
      ) : (
        <>
          <div className="field">
            <label>
              <span>{t.noteField(title)}</span>
              <textarea autoFocus rows={5} maxLength={NOTE_MAX} value={draft} onChange={(event) => write(event.target.value)} onBlur={() => void flush()} />
            </label>
          </div>
          <button type="button" className="button" onClick={() => void close()}>{t.closeNote}</button>
        </>
      )}
      <p role="status" className={kept ? "hint" : "sr-only"}>{kept ? t.noteKept : ""}</p>
      {kept === false && <p role="alert" className="notice notice-warn">{t.noteFailed}</p>}
    </div>
  );
}
