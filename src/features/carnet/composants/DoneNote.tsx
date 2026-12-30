"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { NOTE_MAX } from "@/features/preparation-sorties/logique/parcours/prep";
import { frCarnet as t } from "@/shared/i18n/fr-carnet";
import { useKeptSave } from "./useKeptSave";

/** La note d'une sortie faite : gardée pendant qu'on l'écrit, et au plus tard en quittant le champ. */
export function DoneNote({ title, note, save }: { title: string; note: string; save: (note: string) => Promise<boolean> }) {
  /** `null` : le champ est fermé. */
  const [draft, setDraft] = useState<string | null>(null);
  const { kept, write: keep, flush, forget } = useKeptSave<string>(save, (_, next) => next);
  const toggle = useRef<HTMLButtonElement>(null);

  const write = (text: string) => {
    setDraft(text);
    keep(text);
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
          <button ref={toggle} type="button" className="button button-quiet" data-tone={note ? "moyen" : "valide"} aria-label={t.answer(note ? t.editNote : t.note, title)}
            onClick={() => { forget(); setDraft(note); }}>{note ? t.editNote : t.note}</button>
        </>
      ) : (
        <>
          <div className="field">
            <label>
              <span>{t.noteField(title)}</span>
              <textarea autoFocus rows={5} maxLength={NOTE_MAX} value={draft} onChange={(event) => write(event.target.value)} onBlur={() => void flush()} />
            </label>
          </div>
          <button type="button" className="button" data-tone="valide" onClick={() => void close()}>{t.closeNote}</button>
        </>
      )}
      <p role="status" className={kept ? "hint" : "sr-only"}>{kept ? t.noteKept : ""}</p>
      {kept === false && <p role="alert" className="notice notice-warn">{t.noteFailed}</p>}
    </div>
  );
}
