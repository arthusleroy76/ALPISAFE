"use client";

import { useId, useState, type ReactNode } from "react";
import { findingLines, altitudeText, aspectText, coordinates, copyText, whenText } from "@/features/communaute/logique/resume";
import { isOld } from "@/features/communaute/logique/fraicheur";
import type { Observation } from "@/features/communaute/logique/observation";
import { observationTexts } from "@/shared/i18n/fr-observations";
import { Photo } from "./Photo";

const t = observationTexts.card;

export function ObservationCard({ observation, now, actions, preview }: {
  observation: Observation;
  now: number;
  actions?: ReactNode;
  /** Relecture avant enregistrement : la carte ne se dit pas gardée. */
  preview?: boolean;
}) {
  const title = useId();
  const lines = findingLines(observation, now);
  const allOld = isOld(observation, now);
  const when = whenText(observation.observedAt, now);
  return (
    <article className="obs-card" aria-labelledby={title}>
      <h3 id={title}>{preview ? t.preview : t.title}</h3>
      <ul className="obs-findings">
        {lines.map((line) => <li key={line.kind}>{line.text}{line.old && !allOld && ` ${t.oldLine}`}</li>)}
      </ul>
      {allOld && <p className="notice">{t.old(when)}</p>}
      <p>{t.observed(when)}</p>
      <p>{[observation.massif, coordinates(observation.point)].filter(Boolean).join(" · ")}</p>
      <p>{[altitudeText(observation.altitudeM), aspectText(observation.aspect), observationTexts.modes[observation.mode]].join(" · ")}</p>
      {observation.trained && <p>{t.trained}</p>}
      {observation.note && <p className="obs-note">{observation.note}</p>}
      {observation.photos.length > 0 && (
        <div className="obs-photos">
          {observation.photos.map((blob, i) => <Photo key={i} blob={blob} alt={observationTexts.photos.alt(i + 1)} />)}
        </div>
      )}
      {actions}
    </article>
  );
}

export function CardActions({ observation, onDelete }: { observation: Observation; onDelete: () => Promise<void> }) {
  /** `refused` : le texte reste affiché, à sélectionner. */
  const [copied, setCopied] = useState<"done" | { refused: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    const text = copyText(observation, Date.now());
    try {
      await navigator.clipboard.writeText(text);
      setCopied("done");
    } catch {
      setCopied({ refused: text });
    }
  };
  const remove = () => {
    if (window.confirm(t.removeAsk)) void onDelete().catch(() => setFailed(true));
  };
  return (
    <>
      <div className="row">
        <button type="button" className="button button-primary" data-tone={copied === "done" ? "valide" : undefined} onClick={() => void copy()}>{t.copy}</button>
        <button type="button" className="button button-quiet" data-tone="danger" onClick={remove}>{t.remove}</button>
      </div>
      <p role="status" className="hint">{copied === "done" ? t.copied : copied ? t.notCopied : ""}</p>
      {typeof copied === "object" && copied && <textarea className="obs-copy" readOnly aria-label={t.copy} value={copied.refused} rows={8} />}
      {failed && <p role="alert" className="field-error">{t.notRemoved}</p>}
    </>
  );
}
