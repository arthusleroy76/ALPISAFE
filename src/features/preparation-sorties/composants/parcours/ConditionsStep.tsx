"use client";

import { drawnAway } from "@/features/preparation-sorties/logique/sortie/drawn";
import { placeTexts } from "@/shared/i18n/fr-lieu-date";
import dynamic from "next/dynamic";
import { useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { AvalancheBulletin } from "@/features/meteo-avalanches/avalanches/composants/AvalancheBulletin";
import { useAvalanche, useItalyAranBulletins, type ShownBulletins } from "@/features/meteo-avalanches/avalanches/composants/useAvalanche";
import { useFrenchAvalanche } from "@/features/meteo-avalanches/avalanches/composants/useFrenchAvalanche";
import { ElsewhereAt } from "@/features/preparation-sorties/composants/atelier/ElsewhereSection";
import { AINEVA_REGIONS, type AinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import { RiskIcon } from "@/ui/composants/RiskIcon";
import { extractAt, extractOfBra, type BulletinExtract } from "@/features/preparation-sorties/logique/parcours/bulletin";
import { restoreNote, withBulletinRead, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import { placeKey, SIGNS, TERRAIN_AREA_MAX, TERRAIN_MAX, TERRAIN_SOURCE_MAX, TERRAIN_TEXT_MAX, type Basis, type PrepPlace, type TerrainNote } from "@/features/preparation-sorties/logique/parcours/prep";
import { observedAge } from "@/features/preparation-sorties/logique/parcours/review";
import { readRelief, terrainTimeline, trackKey } from "@/features/preparation-sorties/logique/parcours/terrain";
import { keptZones, startSentence, zoneLabel } from "@/features/preparation-sorties/logique/parcours/zones";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { zoneTexts } from "@/shared/i18n/fr-point-haut";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { frPrepareEtapes } from "@/shared/i18n/fr-prepare-etapes";
import { elsewhereTexts } from "@/shared/i18n/fr-elsewhere";
import { pictoTexts as p, SIGN_LABELS } from "@/shared/i18n/fr-pictos";
import { fetchBulletin, fetchEuregioBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche";
import { fetchBra } from "@/features/meteo-avalanches/avalanches/donnees/bra";
import { useBulletinHalo } from "./BulletinHalo";
import { Gate, NeedPlace } from "./Gate";
import { MiniMap } from "./MiniMap";
import { useParcours, useStepVisit } from "./PrepContext";
import { focusShown, Reasons } from "./Reasons";

/** À la demande : les fiches et leurs textes ne pèsent pas sur les autres étapes. */
const TrackTerrainBlock = dynamic(() => import("./TrackTerrainBlock"), { ssr: false });
const DangersBlock = dynamic(() => import("@/features/preparation-sorties/composants/dangers/DangersBlock"));
const t = frPrepareEtapes.conditions;
type Kind = TerrainNote["kind"];
const blank = (kind: Kind): TerrainNote => ({ id: "", kind, text: "", observedOn: "", area: "", source: "", addedOn: "", signs: [] });

function useNotes() {
  const { outing, update } = useParcours();
  const notes = outing?.prep?.terrain ?? [];
  const write = (change: (list: TerrainNote[]) => TerrainNote[]) => update((now) => withContent(now, "conditions", { prep: { terrain: change(now.prep?.terrain ?? []) } }));
  const save = (note: TerrainNote) => write((list) => (note.id
    ? list.map((item) => (item.id === note.id ? note : item))
    : [...list, { ...note, id: `n${Date.now().toString(36)}`, addedOn: new Date().toISOString() }]));
  const [removed, setRemoved] = useState<{ note: TerrainNote; at: number; basis?: Basis }[]>([]);
  const remove = (id: string) => {
    const at = notes.findIndex((item) => item.id === id);
    setRemoved((list) => [...list, { note: notes[at], at, basis: outing?.prep?.basis.conditions }]);
    write((list) => list.filter((item) => item.id !== id));
  };
  const restore = (id: string) => {
    const found = removed.find((item) => item.note.id === id);
    if (!found) return;
    update((now) => restoreNote(now, found.note, found.at, found.basis));
    setRemoved((list) => list.filter((item) => item !== found));
  };
  // Les notes supprimées gardent leur place à l'écran, le temps de pouvoir les remettre.
  const all = removed.reduceRight((list, { note, at }) => [...list.slice(0, at), note, ...list.slice(at)], notes);
  const gone = new Set(removed.map((item) => item.note.id));
  return { notes, all, gone, save, remove, restore };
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
          <fieldset className="risk-signs checklist prep-wide">
            <legend>{p.signs}</legend>
            {SIGNS.map((sign) => (
              <label key={sign}>
                <input type="checkbox" checked={draft.signs.includes(sign)} onChange={(event) => set({ signs: SIGNS.filter((item) => (item === sign ? event.target.checked : draft.signs.includes(item))) })} />
                <RiskIcon name={sign} />
                {SIGN_LABELS[sign]}
              </label>
            ))}
          </fieldset>
          <div className="field prep-wide"><label>{t.from}<input type="text" maxLength={TERRAIN_SOURCE_MAX} value={draft.source} onChange={(event) => set({ source: event.target.value })} /></label></div>
        </>
      )}
      <div className="row prep-wide">
        <button type="submit" className="button" data-tone="valide">{t.keep}</button>
        <button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={onClose}>{t.drop}</button>
      </div>
    </form>
  );
}

function Removed({ onRestore }: { onRestore: () => void }) {
  return (
    <p className="prep-links">
      <span>{t.removed}</span>
      <button type="button" className="button button-quiet button-petit" data-tone="moyen" autoFocus onClick={onRestore}>{t.restore}</button>
    </p>
  );
}

function Note({ note, onEdit, onRemove }: { note: TerrainNote; onEdit: () => void; onRemove: () => void }) {
  return (
    <>
      <p>{note.text}</p>
      {note.signs.length > 0 && (
        <ul className="risk-signs-seen" aria-label={p.seen}>
          {note.signs.map((sign) => <li key={sign}><RiskIcon name={sign} />{SIGN_LABELS[sign]}</li>)}
        </ul>
      )}
      <p className="prep-links">
        <button type="button" className="button button-quiet button-petit" data-tone="moyen" data-focus={`edit-${note.id}`} aria-label={t.of(t.edit, note.text)} onClick={onEdit}>{t.edit}</button>
        <button type="button" className="button button-quiet button-petit" data-tone="danger" aria-label={t.of(t.remove, note.text)} onClick={onRemove}>{t.remove}</button>
      </p>
    </>
  );
}

function Column({ kind, title, add }: { kind: Kind; title: string; add: string }) {
  const { now } = useParcours();
  const { notes, all, gone, save, remove, restore } = useNotes();
  const [editing, setEditing] = useState<TerrainNote | null>(null);
  const shown = kind === "terrain" ? terrainTimeline(all) : all.filter((note) => note.kind === "perso");
  const focusEdit = (id: string) => focusShown(id ? `[data-focus="edit-${CSS.escape(id)}"]` : `[data-focus="add-${kind}"]`);
  const close = (id: string) => {
    flushSync(() => setEditing(null));
    focusEdit(id);
  };
  const takeBack = (id: string) => {
    flushSync(() => restore(id));
    focusEdit(id);
  };
  const form = (note: TerrainNote) => <NoteForm key={note.id || "new"} note={note} onSave={save} onClose={() => close(note.id)} />;
  const body = (note: TerrainNote) => {
    if (gone.has(note.id)) return <Removed onRestore={() => takeBack(note.id)} />;
    return editing?.id === note.id ? form(note) : <Note note={note} onEdit={() => setEditing(note)} onRemove={() => remove(note.id)} />;
  };
  const titleId = `prep-${kind}`;

  return (
    <section className={kind === "terrain" ? "prep-returns" : "prep-mine"} aria-labelledby={titleId}>
      <div className="prep-column-head">
        <h2 id={titleId}>{title}</h2>
        {editing?.id !== "" && notes.length < TERRAIN_MAX && <button type="button" className="button" data-tone="valide" data-focus={`add-${kind}`} onClick={() => setEditing(blank(kind))}>{add}</button>}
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
          {shown.every((note) => gone.has(note.id)) && <p className="prep-nothing">{t.none}</p>}
        </>
      ) : (
        shown.length > 0 && <ul className="prep-opinions">{shown.map((note) => <li key={note.id}>{body(note)}</li>)}</ul>
      )}
    </section>
  );
}

/** Chaque bulletin lu pour ce lieu laisse un extrait avec la sortie, pour la feuille « Relire ». Un échec n'efface rien. */
function useKeptBulletins(place: PrepPlace) {
  const { outing, update } = useParcours();
  const id = outing?.id;
  const keep = (extract: BulletinExtract | null) => {
    if (extract) update((now) => (now.id === id ? withBulletinRead(now, extract) : now));
  };
  const zoned = (service: "slf" | "euregio", ask: typeof fetchBulletin) => async () => {
    const answer = await ask();
    if (answer.status === "ok") keep(extractAt(service, answer.bulletins, place, Math.max(Date.now(), answer.receivedAt)));
    return answer;
  };
  const massif = async (id: number) => {
    const answer = await fetchBra(id);
    if (answer.status === "ok") keep(extractOfBra(answer.bulletin, placeKey(place), Math.max(Date.now(), answer.receivedAt)));
    return answer;
  };
  const italyAran = (region: AinevaRegion | null, answer: ShownBulletins) => {
    const at = Math.max(Date.now(), answer.receivedAt);
    keep(region ? extractAt("aineva", answer.bulletins, place, at, [AINEVA_REGIONS[region].producer]) : extractAt("aran", answer.bulletins, place, at));
  };
  return { slf: zoned("slf", fetchBulletin), euregio: zoned("euregio", fetchEuregioBulletin), massif, italyAran };
}

/** Le lieu choisi n'a pas de bulletin, mais la trace peut en traverser : ne jamais laisser croire qu'il n'y en a aucun. */
function traceNote(outing: SavedOuting): string | undefined {
  if (!outing.main) return undefined;
  const zones = keptZones(outing).filter((zone) => !zone.stale).map((zone) => zone.entry);
  const relief = readRelief(outing.prep?.relief);
  const read = relief?.track === trackKey(outing.main.text) && relief.bulletin?.day === outing.details.date ? relief.bulletin.area : undefined;
  if (zones.length) return startSentence(read, zones) ?? zoneTexts.crossed(zones.map(zoneLabel).join(" ; "));
  return read ? zoneTexts.noZone : zoneTexts.notReadYet;
}

function Compare({ place, braAvailable }: { place: PrepPlace; braAvailable: boolean }) {
  const kept = useKeptBulletins(place);
  const slf = useAvalanche(kept.slf);
  const euregio = useAvalanche(kept.euregio);
  const french = useFrenchAvalanche(place, kept.massif);
  const italyAran = useItalyAranBulletins(kept.italyAran);
  const point = { lat: place.lat, lng: place.lng };
  const { outing } = useParcours();
  const note = outing ? traceNote(outing) : undefined;
  const halo = useBulletinHalo(outing);
  return (
    <>
      <div className="prep-sources">
        <div className="prep-bulletin" id="bulletin">
          <AvalancheBulletin point={point} slf={slf} euregio={euregio} french={braAvailable ? french : null} italyAran={italyAran} readLabel={t.bulletin} uncoveredNote={note} />
        </div>
        <MiniMap step="conditions" halo={halo} />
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
      {drawnAway(outing) && <p className="notice">{placeTexts.awayBulletin(place.name)}</p>}
      <Compare key={`${outing.id}-${place.lat},${place.lng}`} place={place} braAvailable={braAvailable} />
      <TrackTerrainBlock braAvailable={braAvailable} />
      <DangersBlock key={outing.id} outing={outing} />
    </>
  );
}

export default function ConditionsStep({ braAvailable }: { braAvailable: boolean }) {
  return <Gate><Body braAvailable={braAvailable} /></Gate>;
}
