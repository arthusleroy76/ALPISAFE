"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useParcours } from "@/features/preparation-sorties/composants/parcours/PrepContext";
import { useTrackRead } from "@/features/preparation-sorties/composants/parcours/useTrack";
import { DANGER_NOTE_MAX, withDangerNote } from "@/features/preparation-sorties/logique/dangers/notes";
import { factsFor, type Fact, type Known } from "@/features/preparation-sorties/logique/dangers/facts";
import { reliefFor, shownDangers, topFor } from "@/features/preparation-sorties/logique/dangers/shown";
import type { DangerId } from "@/features/preparation-sorties/logique/dangers/table";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frDangers as t } from "@/shared/i18n/fr-dangers";
import "./dangers.css";

function Go({ go, id }: { go: NonNullable<Fact["go"]>; id: string }) {
  // Le bulletin et le terrain de la trace sont sur cette page : une ancre suffit.
  if (go.step === "conditions") return <a href="#bulletin">{go.label}</a>;
  if (go.step === "terrain") return <a href="#prep-track-terrain">{go.label}</a>;
  return <Link href={go.step === "carte" ? "/fr/carte" : prepHref(go.step, id)} prefetch={false}>{go.label}</Link>;
}

function Danger({ id, name, outing, known }: { id: DangerId; name: string; outing: SavedOuting; known: Known }) {
  const { update } = useParcours();
  const text = t.dangers[id];
  return (
    <li>
      <details>
        <summary><h3>{name}</h3></summary>
        <div className="dangers-body">
          <div className="dangers-facts">
            <h4>{t.facts}</h4>
            <ul>
              {factsFor(id, outing, known).map((fact) => (
                <li key={fact.text}>{fact.text}{fact.go && <> <Go go={fact.go} id={outing.id} /></>}</li>
              ))}
            </ul>
          </div>
          <dl>
            {(["what", "favours", "effects", "prevent", "protect", "act"] as const).map((part) => {
              const value = text[part];
              return (
                <div key={part}>
                  <dt>{t.labels[part]}</dt>
                  <dd>{typeof value === "string" ? value : <ul>{value.map((line) => <li key={line}>{line}</li>)}</ul>}</dd>
                </div>
              );
            })}
          </dl>
          {text.link && <p><a href={text.link.url} target="_blank" rel="noopener">{text.link.label}</a></p>}
          <ul className="dangers-sources">
            {text.sources.map((source) => (
              <li key={source}><a href={t.sources[source].url} target="_blank" rel="noopener">{t.from(t.sources[source].publisher)}</a> <span>{t.sources[source].title}</span></li>
            ))}
          </ul>
          <p className="hint">{t.readOn}</p>
          <div className="field">
            <label>
              <span aria-hidden="true">{t.note}</span>
              <textarea rows={2} maxLength={DANGER_NOTE_MAX} aria-label={t.noteOf(name)} value={outing.prep?.dangerNotes?.[id] ?? ""} onChange={(event) => update((now) => withDangerNote(now, id, event.target.value))} />
            </label>
          </div>
        </div>
      </details>
    </li>
  );
}

/** « Dangers à regarder » : des fiches repliées, les faits de la sortie à côté. Aucun score, aucune coche, aucun verdict. */
export default function DangersBlock({ outing }: { outing: SavedOuting }) {
  const { now } = useParcours();
  const { track, failed } = useTrackRead(outing.main?.text ?? null);
  const block = useRef<HTMLElement>(null);
  // Chargé à la demande : l'ancre venue de « Relire » n'existait pas encore quand la page s'est ouverte.
  useEffect(() => {
    if (window.location.hash === "#dangers") block.current?.scrollIntoView();
  }, []);

  const { dangers, noActivity, noDate } = shownDangers(outing);
  const known: Known = { track, trackFailed: failed, now, relief: reliefFor(outing), top: topFor(outing) };

  return (
    <section ref={block} id="dangers" className="dangers" aria-labelledby="dangers-title">
      <h2 id="dangers-title">{t.title}</h2>
      <p>{t.notAll}</p>
      {noActivity && <p className="hint">{t.noActivity} <Link href={`${prepHref("lieu", outing.id)}#activite`} prefetch={false}>{t.chooseActivity}</Link></p>}
      {noDate && <p className="hint">{t.noDate} <Link href={`${prepHref("lieu", outing.id)}#date`} prefetch={false}>{t.chooseDate}</Link></p>}
      <ul className="dangers-list">
        {dangers.map(({ id, name }) => <Danger key={id} id={id} name={name} outing={outing} known={known} />)}
      </ul>
    </section>
  );
}
