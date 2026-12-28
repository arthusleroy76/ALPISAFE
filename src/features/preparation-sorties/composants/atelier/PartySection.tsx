"use client";

import { useState } from "react";
import { addParticipant, PARTICIPANT_NAME_MAX, PARTICIPANTS_MAX, type Details } from "@/features/preparation-sorties/logique/sortie/details";
import { describeProgress, keepChecks, PIECES, setState, type State } from "@/features/preparation-sorties/logique/sortie/party-check";
import { frAtelier } from "@/shared/i18n/fr-atelier";

export function PartySection({ details, onChange }: { details: Details; onChange: (details: Details) => void }) {
  const [name, setName] = useState("");
  const full = details.participants.length >= PARTICIPANTS_MAX;
  const add = () => {
    const participants = addParticipant(details.participants, name);
    if (participants !== details.participants) onChange({ ...details, participants });
    setName("");
  };
  return (
    <section aria-labelledby="party-title" className="stack">
      <h2 id="party-title">Participants</h2>
      <form className="search-line" onSubmit={(event) => { event.preventDefault(); add(); }}>
        <div className="field">
          <label>
            <span>Ajouter une personne</span>
            <input type="text" value={name} maxLength={PARTICIPANT_NAME_MAX} autoComplete="off" disabled={full} onChange={(event) => setName(event.target.value)} />
          </label>
        </div>
        <button type="submit" className="button" disabled={full || !name.trim()}>Ajouter</button>
      </form>
      {details.participants.length > 0 && (
        <ul className="party" aria-label="Participants">
          {details.participants.map((person) => (
            <li key={person} className="person" data-testid="person-card">
              <div className="party-head">
                <div>
                  <strong>{person}</strong>
                  <p className="hint">{describeProgress(details.checks[person])}</p>
                </div>
                <button type="button" className="roadbook-remove" onClick={() => { const participants = details.participants.filter((other) => other !== person); onChange({ ...details, participants, checks: keepChecks(details.checks, participants) }); }} aria-label={`Retirer ${person}`}>Retirer</button>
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
                          <input type="radio" name={`${person}-${piece.id}`} checked={state === choice.value} onChange={() => onChange({ ...details, checks: setState(details.checks, person, piece.id, choice.value) })} />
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
      <p className="hint">{frAtelier.details.party}</p>
    </section>
  );
}
