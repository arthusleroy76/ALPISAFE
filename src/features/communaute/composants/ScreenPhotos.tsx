"use client";

import { useState } from "react";
import type { Change } from "./ScreenFindings";
import { Photo } from "./Photo";
import { shrinkPhoto } from "./photos";
import { NOTE_MAX, PHOTOS_MAX, type ObservationInput } from "@/features/communaute/logique/observation";
import { observationTexts as t } from "@/shared/i18n/fr-observations";

export function ScreenPhotos({ input, photos, busy, onBusy, onPhotos, onChange }: {
  input: ObservationInput;
  photos: Blob[];
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onPhotos: (change: (photos: Blob[]) => Blob[]) => void;
  onChange: Change;
}) {
  const [refused, setRefused] = useState<string[]>([]);
  const add = async (files: File[]) => {
    const unreadable: string[] = [];
    onBusy(true);
    try {
      for (const file of files.slice(0, PHOTOS_MAX - photos.length)) {
        const photo = await shrinkPhoto(file);
        if (photo) onPhotos((now) => [...now, photo].slice(0, PHOTOS_MAX));
        else unreadable.push(file.name);
      }
    } finally {
      onBusy(false);
    }
    setRefused(unreadable);
  };
  return (
    <>
      <div className="field">
        <label>
          <span>{t.photos.add}</span>
          <input
            type="file" accept="image/*" multiple disabled={busy || photos.length >= PHOTOS_MAX}
            onChange={(event) => {
              void add([...(event.target.files ?? [])]);
              event.target.value = "";
            }}
          />
        </label>
      </div>
      <p className="hint">{t.photos.advice}</p>
      <div role="alert">{refused.map((name) => <p key={name} className="field-error">{t.photos.unreadable(name)}</p>)}</div>
      {photos.length > 0 && (
        <ul className="obs-photos">
          {photos.map((blob, i) => (
            <li key={i}>
              <Photo blob={blob} alt={t.photos.alt(i + 1)} />
              <button type="button" className="button button-quiet" data-tone="danger" onClick={() => onPhotos((now) => now.filter((other) => other !== blob))}>{t.photos.remove(i + 1)}</button>
            </li>
          ))}
        </ul>
      )}
      <div className="field">
        <label>
          <span>{t.note.label}</span>
          <textarea maxLength={NOTE_MAX} rows={4} value={input.note} aria-describedby="obs-note-hint" onChange={(event) => onChange({ note: event.target.value })} />
        </label>
        <p id="obs-note-hint" className="hint">{t.note.hint}</p>
      </div>
      <label className="obs-check">
        <input type="checkbox" checked={input.trained} onChange={(event) => onChange({ trained: event.target.checked })} />
        <span>{t.trained}</span>
      </label>
    </>
  );
}
