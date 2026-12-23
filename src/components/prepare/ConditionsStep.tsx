"use client";

import { useState, type FormEvent } from "react";
import { AvalancheBulletin } from "@/components/map/AvalancheBulletin";
import { useAvalanche } from "@/components/map/useAvalanche";
import { useFrenchAvalanche } from "@/components/map/useFrenchAvalanche";
import { ElsewhereAt } from "@/components/outing/ElsewhereSection";
import { MASSIFS } from "@/domain/avalanche/bra";
import { withContent } from "@/domain/prepare/draft";
import { TERRAIN_AREA_MAX, TERRAIN_MAX, TERRAIN_SOURCE_MAX, TERRAIN_TEXT_MAX, type PrepPlace, type TerrainNote } from "@/domain/prepare/prep";
import { observedAge } from "@/domain/prepare/review";
import { terrainTimeline } from "@/domain/prepare/terrain";
import { localDay } from "@/domain/prepare/weather-slots";
import { longDate } from "@/domain/weather/briefing";
import { fr } from "@/i18n/fr";
import { elsewhereTexts } from "@/i18n/fr-elsewhere";
import { fetchEuregioBulletin } from "@/lib/avalanche";
import { Gate, NeedPlace } from "./Gate";
import { MiniMap } from "./MiniMap";
import { useParcours, useStepVisit } from "./PrepContext";
import { Reasons } from "./Reasons";

const t = fr.prepare.conditions;
type Kind = TerrainNote["kind"];
const blank = (kind: Kind): TerrainNote => ({ id: "", kind, text: "", observedOn: "", area: "", source: "", addedOn: "" });

function useNotes() {
  const { outing, update } = useParcours();
  const notes = outing?.prep?.terrain ?? [];
  const write = (change: (list: TerrainNote[]) => TerrainNote[]) => update((now) => withContent(now, "conditions", { prep: { terrain: change(now.prep?.terrain ?? []) } }));
  const save = (note: TerrainNote) => write((list) => (note.id
    ? list.map((item) => (item.id === note.id ? note : item))
    : [...list, { ...note, id: `n${Date.now().toString(36)}`, addedOn: new Date().toISOString() }]));
  const remove = (id: string) => write((list) => list.filter((item) => item.id !== id));
  return { notes, save, remove };
}

/** Le même petit formulaire pour un retour et pour une note : une note n'a que son texte. */
function NoteForm({ note, onSave, onClose }: { note: TerrainNote; onSave: (note: TerrainNote) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(note);
  const set = (patch: Partial<TerrainNote>) => setDraft({ ...draft, ...patch });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.text.trim()) return;
    onSave(draft);
    onClose();
  };
  return (
    <form className="prep-note-form" onSubmit={submit}>
      <div className="field prep-wide">
        <label>{draft.kind === "terrain" ? t.what : t.opinion}<textarea autoFocus required rows={3} maxLength={TERRAIN_TEXT_MAX} value={draft.text} onChange={(event) => set({ text: event.target.value })} /></label>
      </div>
      {draft.kind === "terrain" && (
        <>
          <div className="field"><label>{t.observedOn}<input type="date" max={localDay(new Date())} value={draft.observedOn} onChange={(event) => set({ observedOn: event.target.value })} /></label></div>
          <div className="field"><label>{t.area}<input type="text" maxLength={TERRAIN_AREA_MAX} value={draft.area} onChange={(event) => set({ area: event.target.value })} /></label></div>
          <div className="field prep-wide"><label>{t.from}<input type="text" maxLength={TERRAIN_SOURCE_MAX} value={draft.source} onChange={(event) => set({ source: event.target.value })} /></label></div>
        </>
      )}
      <div className="row prep-wide">
        <button type="submit" className="button">{t.keep}</button>
        <button type="button" className="prep-link" onClick={onClose}>{t.drop}</button>
      </div>
    </form>
  );
}

function Note({ note, onEdit, onRemove }: { note: TerrainNote; onEdit: () => void; onRemove: () => void }) {
  return (
    <>
      <p>{note.text}</p>
      <p className="prep-links">
        <button type="button" className="prep-link" aria-label={t.of(t.edit, note.text)} onClick={onEdit}>{t.edit}</button>
        <button type="button" className="prep-link" aria-label={t.of(t.remove, note.text)} onClick={onRemove}>{t.remove}</button>
      </p>
    </>
  );
}

function Column({ kind, title, add }: { kind: Kind; title: string; add: string }) {
  const { now } = useParcours();
  const { notes, save, remove } = useNotes();
  const [editing, setEditing] = useState<TerrainNote | null>(null);
  const shown = kind === "terrain" ? terrainTimeline(notes) : notes.filter((note) => note.kind === "perso");
  const form = (note: TerrainNote) => <NoteForm key={note.id || "new"} note={note} onSave={save} onClose={() => setEditing(null)} />;
  const body = (note: TerrainNote) => (editing?.id === note.id ? form(note) : <Note note={note} onEdit={() => setEditing(note)} onRemove={() => remove(note.id)} />);
  const titleId = `prep-${kind}`;

  return (
    <section className={kind === "terrain" ? "prep-returns" : "prep-mine"} aria-labelledby={titleId}>
      <div className="prep-column-head">
        <h2 id={titleId}>{title}</h2>
        {editing?.id !== "" && notes.length < TERRAIN_MAX && <button type="button" className="button" onClick={() => setEditing(blank(kind))}>{add}</button>}
      </div>
      {editing?.id === "" && form(editing)}
      {kind === "terrain" ? (
        <>
          <ol className="prep-timeline">
            <li className="prep-today">{t.today(longDate(localDay(new Date(now))))}</li>
            {shown.map((note) => (
              <li key={note.id}>
                <span className="prep-from">{note.source || t.noSource}</span>
                <div>
                  <p className="prep-age">{[observedAge(note.observedOn, new Date(now)), note.area].filter(Boolean).join(", ")}</p>
                  {body(note)}
                </div>
              </li>
            ))}
          </ol>
          {!shown.length && <p className="prep-nothing">{t.none}</p>}
        </>
      ) : (
        shown.length > 0 && <ul className="prep-opinions">{shown.map((note) => <li key={note.id}>{body(note)}</li>)}</ul>
      )}
    </section>
  );
}

function Compare({ place, braAvailable }: { place: PrepPlace; braAvailable: boolean }) {
  const slf = useAvalanche();
  const euregio = useAvalanche(fetchEuregioBulletin);
  // Le lieu porte le nom d'un massif du bulletin : inutile de le choisir deux fois. Rien n'est demandé pour autant.
  const french = useFrenchAvalanche(place.kind === "massif" ? MASSIFS.find((massif) => massif.name === place.name)?.id : null);
  const point = { lat: place.lat, lng: place.lng };
  return (
    <>
      <div className="prep-sources">
        <div className="prep-bulletin">
          <AvalancheBulletin point={point} slf={slf} euregio={euregio} french={braAvailable ? french : null} readLabel={t.bulletin} />
        </div>
        <MiniMap step="conditions" />
        <Column kind="terrain" title={t.returns} add={t.addReturn} />
        <Column kind="perso" title={t.mine} add={t.addNote} />
      </div>
      <ElsewhereAt point={point} privacy={elsewhereTexts.privacyPlace} />
    </>
  );
}

function Body({ braAvailable }: { braAvailable: boolean }) {
  useStepVisit("conditions");
  const { outing } = useParcours();
  const place = outing?.prep?.place;
  if (!outing || !place) return <NeedPlace />;
  return (
    <>
      <Reasons step="conditions" />
      <Compare key={`${outing.id}-${place.lat},${place.lng}`} place={place} braAvailable={braAvailable} />
    </>
  );
}

export default function ConditionsStep({ braAvailable }: { braAvailable: boolean }) {
  return <Gate><Body braAvailable={braAvailable} /></Gate>;
}
