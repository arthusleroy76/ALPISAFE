"use client";

import { useId, useState } from "react";
import { addParticipant, PARTICIPANT_NAME_MAX, PARTICIPANTS_MAX, type Details } from "@/features/preparation-sorties/logique/sortie/details";
import { describeProgress, PIECES, removePerson, setState, type State } from "@/features/preparation-sorties/logique/sortie/party-check";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { providers } from "@/shared/providers";

type Props = {
  details: Details;
  onChange: (details: Details) => void;
  /** `false` : la liste des personnes se tient ailleurs, ce bloc ne garde que leurs déclarations, sous le titre de son repli. */
  roster?: boolean;
};

export function PartySection({ details, onChange, roster = true }: Props) {
  // Ce bloc existe deux fois quand la carte reste montée derrière Préparer : les groupes radio ne doivent pas se mêler.
  const id = useId();
  const [name, setName] = useState("");
  const full = details.participants.length >= PARTICIPANTS_MAX;
  const add = () => {
    const participants = addParticipant(details.participants, name);
    if (participants !== details.participants) onChange({ ...details, participants });
    setName("");
  };
  return (
    <section aria-labelledby={roster ? "party-title" : undefined} aria-label={roster ? undefined : "Participants"} className="stack">
      {roster && <h2 id="party-title">Participants</h2>}
      {roster && <form className="search-line" onSubmit={(event) => { event.preventDefault(); add(); }}>
        <div className="field">
          <label>
            <span>Ajouter une personne</span>
            <input type="text" value={name} maxLength={PARTICIPANT_NAME_MAX} autoComplete="off" disabled={full} onChange={(event) => setName(event.target.value)} />
          </label>
        </div>
        <button type="submit" className="button" data-tone="valide" disabled={full || !name.trim()}>Ajouter</button>
      </form>}
      {details.participants.length > 0 && (
        <ul className="party" aria-label="Participants">
          {details.participants.map((person) => (
            <li key={person} className="person" data-testid="person-card">
              <div className="party-head">
                <div>
                  <strong>{person}</strong>
                  <p className="hint">{describeProgress(details.checks[person])}</p>
                </div>
                {roster && <button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => onChange(removePerson(details, person))} aria-label={`Retirer ${person}`}>Retirer</button>}
              </div>
              {PIECES.map((piece) => {
                const state = details.checks[person]?.[piece.id] ?? null;
                const choices: { value: State | null; label: string }[] = [
                  { value: null, label: frAtelier.party.notSet },
                  { value: "declare", label: frAtelier.party.declared },
                  { value: "non-fait", label: frAtelier.party.notDone },
                ];
                return (
                  <fieldset key={piece.id} className="party-check">
                    <legend>{piece.label}<span className="sr-only"> : {person}</span></legend>
                    <div className="party-choices">
                      {choices.map((choice) => (
                        <label key={choice.label} data-on={state === choice.value}>
                          <input type="radio" name={`${id}-${person}-${piece.id}`} checked={state === choice.value} onChange={() => onChange({ ...details, checks: setState(details.checks, person, piece.id, choice.value) })} />
                          <span>{choice.label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
              })}
            </li>
          ))}
        </ul>
      )}
      {details.participants.length > 0 && <p className="hint">{frAtelier.party.declaration}</p>}
      {roster && <p className="hint">{frAtelier.details.party(providers.accounts.enabled)}</p>}
    </section>
  );
}
