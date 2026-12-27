"use client";

import { useEffect, useRef, useState } from "react";
import { CardActions, ObservationCard } from "./ObservationCard";
import { ObservationForm } from "./ObservationForm";
import { useObservations } from "./useObservations";
import { deleteObservation, loadDraft, pointFromHash, type Draft } from "@/features/communaute/donnees/carnet";
import { emptyInput, type Spot } from "@/features/communaute/logique/observation";
import { useNow } from "@/shared/hooks/useNow";
import { observationTexts as t } from "@/shared/i18n/fr-observations";

const freshDraft = (): Draft => ({ screen: 0, timing: null, input: emptyInput(), reliefM: null, photos: [] });

type Open = { draft: Draft; arrived: Spot | null };

export function ObservationPage() {
  const { status, list, reload } = useObservations();
  const [form, setForm] = useState<Open | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const now = useNow();
  const savedNote = useRef<HTMLParagraphElement>(null);
  const arrived = useRef<Spot | null>(null);

  useEffect(() => {
    const point = pointFromHash(window.location.hash) ?? arrived.current;
    arrived.current = point;
    // Le point lu, l'adresse l'oublie : ni l'historique ni un partage de la page ne le gardent.
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    let live = true;
    void loadDraft()
      .catch(() => null)
      .then((draft) => {
        if (!live) return;
        setPending(Boolean(draft));
        if (draft || point) setForm({ draft: draft ?? freshDraft(), arrived: point });
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (saved) savedNote.current?.focus();
  }, [saved]);

  const open = async () => {
    setSaved(false);
    setForm({ draft: (await loadDraft().catch(() => null)) ?? freshDraft(), arrived: null });
  };
  const close = async () => {
    arrived.current = null;
    setForm(null);
    setPending(Boolean(await loadDraft().catch(() => null)));
  };
  const done = async () => {
    await reload();
    await close();
    setSaved(true);
  };

  return (
    <div className="obs-page">
      <h1>{t.title}</h1>
      {form ? (
        <ObservationForm initial={form.draft} arrived={form.arrived} onSaved={() => void done()} onClose={() => void close()} />
      ) : (
        <>
          <p>{t.local}</p>
          <p className="hint">{t.lost}</p>
          {saved && <p ref={savedNote} tabIndex={-1} role="status" className="notice">{t.kept}</p>}
          <button type="button" className="button button-primary" onClick={() => void open()}>{pending ? t.resume : t.start}</button>
          {status === "loading" && <p role="status" className="hint">{t.loading}</p>}
          {status === "error" && <p role="alert" className="notice notice-warn">{t.unreadable}</p>}
          {status === "ready" && list.length === 0 && <p className="hint">{t.empty}</p>}
          <ul className="obs-list">
            {list.map((observation) => (
              <li key={observation.id}>
                <ObservationCard observation={observation} now={now} actions={<CardActions observation={observation} onDelete={() => deleteObservation(observation.id).then(reload)} />} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
