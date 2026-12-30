"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CardActions, ObservationCard } from "./ObservationCard";
import { ObservationForm } from "./ObservationForm";
import { useObservations } from "./useObservations";
import { clearDraft, deleteObservation, loadDraft, pointFromHash, resumeDraft, startedElsewhere, type Draft } from "@/features/communaute/donnees/carnet";
import { emptyInput, type Spot } from "@/features/communaute/logique/observation";
import { coordinates, dayText } from "@/features/communaute/logique/resume";
import { useNow } from "@/shared/hooks/useNow";
import { observationTexts as t } from "@/shared/i18n/fr-observations";

const freshDraft = (): Draft => ({ screen: 0, startedAt: new Date().toISOString(), timing: null, input: emptyInput(), reliefM: null, photos: [] });

type Open = { draft: Draft; arrived: Spot | null; resumed: boolean; key: number };
type Question = { draft: Draft; point: Spot };
/** Ce qui vient de se passer : annoncé, et là où va le focus. */
type After = { kind: "saved" | "deleted" | "closed"; at: number };

export function ObservationPage() {
  const { status, list, reload } = useObservations();
  const [form, setForm] = useState<Open | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [pending, setPending] = useState(false);
  const [after, setAfter] = useState<After | null>(null);
  const now = useNow();
  const note = useRef<HTMLParagraphElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  const asking = useRef<HTMLParagraphElement>(null);
  /** La saisie ouverte : la page quittée reste en mémoire, et le brouillon peut ne pas s'écrire. */
  const latest = useRef<Draft | null>(null);
  const received = useRef<Spot | null>(null);
  const shown = useRef(false);
  const opened = useRef(0);

  const keepLatest = useCallback((draft: Draft) => void (latest.current = draft), []);
  /** `draft` à `null` : une observation neuve. */
  const show = useCallback((draft: Draft | null, arrived: Spot | null) => {
    shown.current = true;
    setQuestion(null);
    setAfter(null);
    setForm({ draft: draft ? resumeDraft(draft, Date.now()) : freshDraft(), arrived, resumed: draft !== null, key: ++opened.current });
  }, []);
  const current = async () => latest.current ?? (await loadDraft().catch(() => null));

  useEffect(() => {
    let live = true;
    const receive = () => {
      const point = pointFromHash(window.location.hash);
      // Le point lu, l'adresse l'oublie : ni l'historique ni un partage de la page ne le gardent.
      if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
      if (point) received.current = point;
      void (latest.current ? Promise.resolve(latest.current) : loadDraft().catch(() => null)).then((draft) => {
        if (!live) return;
        const arrived = received.current;
        received.current = null;
        setPending(Boolean(draft));
        if (arrived && draft && startedElsewhere(draft, arrived)) {
          shown.current = true;
          setForm(null);
          setQuestion({ draft, point: arrived });
        } else if (arrived) {
          show(draft, draft?.input.point ? null : arrived);
        } else if (draft && !shown.current) {
          show(draft, null);
        }
      });
    };
    receive();
    window.addEventListener("hashchange", receive);
    return () => {
      live = false;
      window.removeEventListener("hashchange", receive);
    };
  }, [show]);

  useEffect(() => {
    if (after) (after.kind === "closed" ? start : note).current?.focus();
  }, [after]);
  useEffect(() => {
    if (question) asking.current?.focus();
  }, [question]);

  const announce = (kind: After["kind"]) => setAfter((before) => ({ kind, at: (before?.at ?? 0) + 1 }));
  const close = async (kind: "saved" | "closed") => {
    latest.current = null;
    const draft = await loadDraft().catch(() => null);
    setPending(Boolean(draft));
    shown.current = false;
    setForm(null);
    announce(kind);
  };
  const remove = async (id: string) => {
    await deleteObservation(id);
    await reload();
    announce("deleted");
  };
  const restart = async (point: Spot) => {
    if (!window.confirm(t.draft.restartAsk)) return;
    latest.current = null;
    await clearDraft().catch(() => {});
    show(null, point);
  };

  return (
    <div className="obs-page">
      <h1>{t.title}</h1>
      {form && <ObservationForm key={form.key} initial={form.draft} arrived={form.arrived} resumed={form.resumed} onDraft={keepLatest} onSaved={() => void reload().then(() => close("saved"))} onClose={() => void close("closed")} />}
      {question && (
        <>
          <p ref={asking} tabIndex={-1} className="notice">
            {t.draft.pending(question.draft.input.massif ?? coordinates(question.draft.input.point!), dayText(question.draft.startedAt, now))}
          </p>
          <button type="button" className="button button-primary" data-tone="valide" onClick={() => show(question.draft, null)}>{t.draft.resume}</button>
          <button type="button" className="button" data-tone="moyen" onClick={() => void restart(question.point)}>{t.draft.restart}</button>
        </>
      )}
      {!form && !question && (
        <>
          <p>{t.local}</p>
          <p className="hint">{t.lost}</p>
          <p ref={note} tabIndex={-1} role="status" className={after && after.kind !== "closed" ? "notice" : "sr-only"}>
            {after?.kind === "saved" ? t.kept : after?.kind === "deleted" ? t.deleted : ""}
          </p>
          <button ref={start} type="button" className="button button-primary" data-tone="valide" onClick={() => void current().then((draft) => show(draft, null))}>{pending ? t.resume : t.start}</button>
          {status === "loading" && <p role="status" className="hint">{t.loading}</p>}
          {status === "error" && <p role="alert" className="notice notice-warn">{t.unreadable}</p>}
          {status === "ready" && list.length === 0 && <p className="hint">{t.empty}</p>}
          <ul className="obs-list">
            {list.map((observation) => (
              <li key={observation.id}>
                <ObservationCard observation={observation} now={now} actions={<CardActions observation={observation} onDelete={() => remove(observation.id)} />} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
