"use client";

import { useRef, useState } from "react";
import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import { describeDate } from "@/features/preparation-sorties/logique/sortie/details";
import { applyOutcome, type Outcome, type OutingStatus } from "@/features/preparation-sorties/logique/sortie/status";
import { STEPS } from "@/features/preparation-sorties/logique/sortie/steps";
import { fr } from "@/shared/i18n/fr";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import type { Outing } from "./useOuting";
import { useReread, useSaveOuting } from "./useSaveOuting";

const coordinates = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** L'intitulé de ce qui est ouvert : une étape de « Préparer », ou la météo. */
export const sectionLabel = (tab: string, step: string) => (tab === "meteo" ? frAtelier.outingHeader.weather : STEPS.find((item) => item.id === step)?.label ?? "");

type Note = { kind: "done" | "error"; text: string; undo: { status: OutingStatus; date: string } | null };
type ShownNote = Note & { track: LoadedTrack };

/** Nom, secteur, date, étape et état d'enregistrement de la sortie, avec le report et l'annulation comme issues normales. */
export function OutingHeader({ track, outing, section }: { track: LoadedTrack; outing: Outing; section: string }) {
  const { save, saving, label, failed, notice } = useSaveOuting(track, outing);
  useReread(track, outing);
  const [open, setOpen] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [lastNote, setLastNote] = useState<ShownNote | null>(null);
  // Le message et son « Rétablir » ne valent que pour la sortie à l'écran au moment du geste.
  const note = lastNote?.track === track ? lastNote : null;
  const setNote = (next: Note) => setLastNote({ ...next, track });
  const toggle = useRef<HTMLButtonElement>(null);
  const name = outing.title.trim() || track.gpx.name;
  const area = outing.details.area.trim();
  const start = track.samples[0];
  const date = describeDate(outing.details.date, "");
  const wanted = describeDate(newDate, "");
  const { status } = outing;
  const now = { status, date: outing.details.date };

  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };
  /** L'état ne change à l'écran qu'une fois l'enregistrement fini ; en cas de refus, l'état d'avant reste. */
  const choose = async (outcome: Outcome, done: (label: string) => string, date?: string) => {
    const next = applyOutcome(outcome, now, date);
    const ok = await save({ status: next.status, date: next.date });
    if (ok === null) return;
    if (!ok) return setNote({ kind: "error", text: frAtelier.outingHeader.notChanged, undo: null });
    setNote({ kind: "done", text: done(describeDate(next.date, "")?.label ?? ""), undo: outcome === "draft" ? null : now });
    setNewDate("");
    close();
  };
  const restore = async (before: { status: OutingStatus; date: string }) => {
    const ok = await save(before);
    if (ok === null) return;
    setNote(ok ? { kind: "done", text: frAtelier.outingHeader.undone, undo: null } : { kind: "error", text: frAtelier.outingHeader.notChanged, undo: null });
  };
  const resume = async () => {
    const ok = await save({ status: "preparation" });
    if (ok === null) return;
    setNote(ok ? { kind: "done", text: frAtelier.outingHeader.resumed, undo: now } : { kind: "error", text: frAtelier.outingHeader.notChanged, undo: null });
  };

  return (
    <section className="outing-header" aria-label={frAtelier.outingHeader.label} onKeyDown={(event) => { if (event.key === "Escape" && open) close(); }}>
      <div className="outing-header-top">
        <p className="outing-header-name">{name}</p>
        {status !== "preparation" && <><span className="sr-only">, </span><span className="pill">{fr.saved.status[status]}</span></>}
        {status !== "faite" && (
          <button ref={toggle} type="button" className="button" data-tone="moyen" aria-expanded={open} aria-controls="outing-report" onClick={() => setOpen((now) => !now)}>{frAtelier.outingHeader.openReport}</button>
        )}
      </div>
      <p className="outing-header-meta">
        <span>{area || `${frAtelier.outingHeader.areaMissing}${start ? ` · ${frAtelier.outingHeader.start(`${coordinates.format(start.lat)}, ${coordinates.format(start.lon)}`)}` : ""}`}</span>
        <span>{date?.label ?? frAtelier.outingHeader.dateMissing}</span>
        <span>{section}</span>
      </p>
      <div className="outing-header-actions">
        <button type="button" className="button button-primary" data-tone="valide" disabled={saving} onClick={() => void save()}>{frAtelier.outingHeader.save}</button>
        {status !== "preparation" && <button type="button" className="button" data-tone={status === "faite" ? "moyen" : "valide"} disabled={saving} onClick={() => void resume()}>{status === "faite" ? fr.prepare.status.notDone : frAtelier.outingHeader.resume}</button>}
        <p role="status" className="outing-header-state">{label}</p>
      </div>
      {failed && <p role="alert" className="notice notice-warn">{frAtelier.outingHeader.failed}</p>}
      {notice && <p role="alert" className="notice notice-warn">{notice}</p>}
      {note && (
        <div className="outing-header-note">
          <p role={note.kind === "error" ? "alert" : "status"} className={note.kind === "error" ? "notice notice-warn" : "notice"}>{note.text}</p>
          {note.undo && <button type="button" className="button" data-tone="moyen" disabled={saving} onClick={() => void restore(note.undo!)}>{frAtelier.outingHeader.undo}</button>}
        </div>
      )}
      {open && status !== "faite" && (
        <div id="outing-report" role="group" aria-labelledby="outing-report-title" className="outing-report">
          <h2 id="outing-report-title">{frAtelier.outingHeader.reportTitle}</h2>
          <p className="hint">{frAtelier.outingHeader.reportNote}</p>
          <div className="outing-report-date">
            <div className="field">
              <label>
                <span>{frAtelier.outingHeader.newDateLabel}</span>
                <input type="date" value={newDate} onChange={(event) => setNewDate(event.target.value)} />
              </label>
            </div>
            <button type="button" className="button" data-tone="valide" disabled={saving || !wanted} onClick={() => void choose("new-date", frAtelier.outingHeader.newDateDone, newDate)}>{frAtelier.outingHeader.saveNewDate}</button>
          </div>
          <ul className="outing-report-outcomes">
            <li><button type="button" className="button" data-tone="moyen" disabled={saving} onClick={() => void choose("no-date", () => frAtelier.outingHeader.reportedDone)}>{frAtelier.outingHeader.noDate}</button></li>
            <li><button type="button" className="button" data-tone="danger" disabled={saving} onClick={() => void choose("cancel", () => frAtelier.outingHeader.cancelledDone)}>{frAtelier.outingHeader.cancel}</button></li>
            <li><button type="button" className="button" data-tone="moyen" disabled={saving} onClick={() => void choose("draft", () => frAtelier.outingHeader.draftDone)}>{frAtelier.outingHeader.draft}</button></li>
          </ul>
        </div>
      )}
    </section>
  );
}
