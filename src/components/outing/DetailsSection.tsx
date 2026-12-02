"use client";

import { useState } from "react";
import { addParticipant, DAYS_MAX, describeDate, parseDays, PARTICIPANT_NAME_MAX, PARTICIPANTS_MAX, type Details } from "@/domain/outing/details";
import { keepChecks, PIECES, setState, type State } from "@/domain/outing/party-check";
import { ACTIVITIES, type ActivityId } from "@/domain/outing/rating";
import { fr } from "@/i18n/fr";

/** Date du jour sur l'appareil, au format des champs de date. */
const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

export function DetailsSection({ details, activity, onChange, onActivity }: {
  details: Details;
  activity: ActivityId | "";
  onChange: (details: Details) => void;
  onActivity: (activity: ActivityId | "") => void;
}) {
  const [name, setName] = useState("");
  const date = describeDate(details.date, today());
  const wrongDays = parseDays(details.days) === null;
  const full = details.participants.length >= PARTICIPANTS_MAX;
  const add = () => {
    const participants = addParticipant(details.participants, name);
    if (participants !== details.participants) onChange({ ...details, participants });
    setName("");
  };
  return (
    <section aria-labelledby="details-title" className="stack">
      <h2 id="details-title">Ta sortie</h2>
      <div className="field">
        <label>
          <span>Activité</span>
          <select value={activity} onChange={(event) => onActivity(event.target.value as ActivityId | "")}>
            <option value="">Non précisée</option>
            {ACTIVITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
      </div>
      <div className="fields">
        <div className="field">
          <label>
            <span>Date de départ</span>
            <input type="date" value={details.date} onChange={(event) => onChange({ ...details, date: event.target.value })} />
          </label>
        </div>
        <div className="field">
          <label>
            <span>Nombre de jours</span>
            <input type="text" inputMode="numeric" autoComplete="off" placeholder="1" value={details.days} aria-invalid={wrongDays} aria-describedby={wrongDays ? "days-help" : undefined} onChange={(event) => onChange({ ...details, days: event.target.value })} />
          </label>
        </div>
      </div>
      {wrongDays && <p id="days-help" role="alert" className="field-error">Un nombre entier de 1 à {DAYS_MAX}.</p>}
      {date && <p className="hint">{date.label}</p>}
      {date?.past && <p className="notice notice-warn">{fr.details.pastDate}</p>}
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
            <li key={person}>
              <div className="party-head">
                <span>{person}</span>
                <button type="button" className="roadbook-remove" onClick={() => { const participants = details.participants.filter((other) => other !== person); onChange({ ...details, participants, checks: keepChecks(details.checks, participants) }); }} aria-label={`Retirer ${person}`}>Retirer</button>
              </div>
              {PIECES.map((piece) => {
                const state = details.checks[person]?.[piece.id] ?? null;
                const choices: { value: State | null; label: string }[] = [
                  { value: null, label: fr.party.notSet },
                  { value: "declare", label: fr.party.declared },
                  { value: "non-fait", label: fr.party.notDone },
                ];
                return (
                  <fieldset key={piece.id} className="party-check">
                    <legend>{`${piece.label} : ${person}`}</legend>
                    {choices.map((choice) => (
                      <label key={choice.label}>
                        <input type="radio" name={`${person}-${piece.id}`} checked={state === choice.value} onChange={() => onChange({ ...details, checks: setState(details.checks, person, piece.id, choice.value) })} />
                        <span>{choice.label}</span>
                      </label>
                    ))}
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
