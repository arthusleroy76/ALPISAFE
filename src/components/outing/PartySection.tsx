"use client";

import { useState } from "react";
import { addParticipant, PARTICIPANT_NAME_MAX, PARTICIPANTS_MAX, type Details } from "@/domain/outing/details";
import { describeProgress, keepChecks, PIECES, setState, type State } from "@/domain/outing/party-check";
import { fr } from "@/i18n/fr";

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
                const choices: { value: State | null; label: string; mark: string }[] = [
                  { value: null, label: fr.party.notSet, mark: "?" },
                  { value: "declare", label: fr.party.declared, mark: "✔" },
                  { value: "non-fait", label: fr.party.notDone, mark: "✖" },
                ];
                return (
                  <fieldset key={piece.id} className="party-check">
                    <legend>{piece.label}<span className="sr-only"> : {person}</span></legend>
                    <div className="party-choices">
                      {choices.map((choice) => (
                        <label key={choice.label} data-on={state === choice.value}>
                          <input type="radio" name={`${person}-${piece.id}`} checked={state === choice.value} onChange={() => onChange({ ...details, checks: setState(details.checks, person, piece.id, choice.value) })} />
                          <span aria-hidden="true" className="mark">{choice.mark}</span>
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
      {details.participants.length > 0 && <p className="hint">{fr.party.declaration}</p>}
      <p className="hint">{fr.details.party}</p>
    </section>
  );
}
