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

  const flush = async () => {
    const waiting = pending.current;
    if (!waiting) return;
    pending.current = null;
    window.clearTimeout(waiting.timer);
    setKept(await save(waiting.text));
  };
  const latest = useRef(flush);
  useEffect(() => {
    latest.current = flush;
  });
  // La ligne peut disparaître ou la page se fermer avant la fin de l'attente.
  useEffect(() => {
    const leave = () => void latest.current();
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);

  const write = (text: string) => {
    setDraft(text);
    setKept(null);
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = { text, timer: window.setTimeout(() => void latest.current(), WAIT_MS) };
  };
  const close = () => {
    void flush();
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
          <button type="button" className="button" onClick={close}>{t.closeNote}</button>
        </>
      )}
      <p role="status" className="hint">{kept === null ? "" : kept ? t.noteKept : t.said.failed}</p>
    </div>
  );
}
