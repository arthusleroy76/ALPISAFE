"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { checkDraft, choicesFor, type DeclaredField, type Draft } from "@/features/refuges/logique/declarations";
import { parisDay } from "@/features/refuges/logique/paris-day";
import { declarationErrors, declaredFields } from "@/shared/i18n/fr-refuges-declarations";
import { gardien as t } from "@/shared/i18n/fr-refuges-gardien";

const shift = (day: string, days: number) => new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);

type Props = {
  field: DeclaredField;
  today: string;
  direct: boolean;
  sending: boolean;
  onSubmit: (draft: Draft) => void;
  /** La saisie change : une question posée sur l'ancienne ne vaut plus. */
  onEdit: () => void;
  onCancel: () => void;
};

/** Le formulaire court d'un champ : valeur, « à partir de », « jusqu'au » facultatif. */
export function DeclareForm({ field, today, direct, sending, onSubmit, onEdit, onCancel }: Props) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [value, setValue] = useState("");
  // `null` : pas touché, la case suit le jour même après minuit.
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  /** Une présence ne vaut que pour son jour : la fin suit le début, sans passer avant aujourd'hui. */
  const defaultEnd = (day: string) => (field !== "presence" ? "" : start && start > day ? start : day);
  const [error, setError] = useState<string | null>(null);
  const choices = choicesFor(field);
  const { label, values } = declaredFields[field];
  const free = field === "restrictions" || field === "information";

  useEffect(() => form.current?.querySelector<HTMLElement>("input, textarea")?.focus(), []);

  const edit = (set: (next: string) => void) => (next: string) => {
    set(next);
    setError(null);
    onEdit();
  };

  // Le message commun de « valeur » ne parle que des textes libres.
  const refusal = (invalid: NonNullable<ReturnType<typeof checkDraft>>) =>
    invalid !== "valeur" || free ? declarationErrors[invalid] : choices ? t.noChoice : t.badPlaces;

  function submit(event: FormEvent) {
    event.preventDefault();
    // Une date à moitié saisie se lit vide : sans ce contrôle, elle deviendrait « sans fin ».
    if ([...form.current!.querySelectorAll<HTMLInputElement>('input[type="date"]')].some((input) => input.validity.badInput)) return setError(t.badDate);
    const now = parisDay();
    const draft = { field, value: free ? value.trim() : value, start: start ?? now, end: (end ?? defaultEnd(now)) || null };
    const invalid = checkDraft(draft, now);
    setError(invalid && refusal(invalid));
    if (!invalid) onSubmit(draft);
  }

  return (
    <form ref={form} className="gardien-form" aria-label={label} noValidate onSubmit={submit}>
      {choices ? (
        <fieldset className="gardien-choix">
          <legend>{t.value}</legend>
          {choices.map((choice) => (
            <label key={choice}>
              <input type="radio" name={id} value={choice} checked={value === choice} onChange={() => edit(setValue)(choice)} />
              {values[choice]}
            </label>
          ))}
        </fieldset>
      ) : (
        <label className="compte-field">
          <span>{free ? t.text : t.places}</span>
          {free ? (
            <textarea rows={4} maxLength={500} value={value} onChange={(event) => edit(setValue)(event.target.value)} />
          ) : (
            <input type="number" inputMode="numeric" min={0} max={999} value={value} onChange={(event) => edit(setValue)(event.target.value)} />
          )}
        </label>
      )}
      <div className="gardien-dates">
        <label className="compte-field">
          <span>{t.from}</span>
          <input type="date" min={shift(today, -1)} max={shift(today, 550)} value={start ?? today} onChange={(event) => edit(setStart)(event.target.value)} />
        </label>
        <label className="compte-field">
          <span>{t.until}</span>
          <input type="date" min={today} max={shift(today, 550)} value={end ?? defaultEnd(today)} onChange={(event) => edit(setEnd)(event.target.value)} />
        </label>
      </div>
      {!direct && <p className="gardien-meta">{t.validationShort}</p>}
      <div aria-live="polite">{error && <p className="notice notice-warn">{error}</p>}</div>
      <div className="gardien-gestes">
        <button type="submit" className="button button-primary" data-tone="valide" disabled={sending}>{sending ? t.sending : direct ? t.save : t.propose}</button>
        <button type="button" className="button button-quiet" data-tone="danger" onClick={onCancel}>{t.cancel}</button>
      </div>
    </form>
  );
}
