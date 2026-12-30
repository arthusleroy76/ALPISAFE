"use client";

import { useState } from "react";
import { addReminder, parseTicked, REMINDER_ACTIVITIES, REMINDER_SEASONS, reminderHint, reminderLines, reminderNotes, seasonOfDate, tickedFor, toggleTicked, type Ticked, type ReminderActivity, type ReminderSeason } from "@/features/preparation-sorties/logique/sortie/reminder";
import type { Item } from "@/features/preparation-sorties/logique/sortie/checklist";
import type { ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";
import { frRappel } from "@/shared/i18n/fr-rappel";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { today } from "@/features/climat-glaciers/useGlaciers";

const KEY = "alpisafe.rappel-checklist";
const MEMENTO = "https://www.chamoniarde.com/images/files/MEMENTO-ecran-8mega.pdf";

/** La mémoire de secours cache un refus : on relit le stockage pour ne pas annoncer des cases gardées à tort. */
const kept = (ticked: Ticked) => {
  try {
    return window.localStorage.getItem(KEY) === JSON.stringify(ticked);
  } catch {
    return false;
  }
};

export function ReminderSection({ items, activity, date, onChange, titled = true, glacier, outingKey, draftKey }: {
  items: Item[];
  activity: ActivityId | "";
  date: string;
  onChange: (items: Item[]) => void;
  /** `false` : le titre est déjà celui du repli qui contient ce bloc. */
  titled?: boolean;
  /** Un glacier sous la trace : lu, rien croisé (`false`), pas lu (absent). */
  glacier?: boolean;
  /** La sortie à qui sont les cases. */
  outingKey: string;
  /** Sa trace : les cases notées avant le premier enregistrement. */
  draftKey?: string;
}) {
  const [stored, setStored] = useStoredValue(KEY, parseTicked);
  const ticked = tickedFor(stored, draftKey ? [outingKey, draftKey] : [outingKey]);
  // Tant que la personne n'a rien choisi ici, l'activité et la saison suivent la sortie.
  const [activityPick, setActivityPick] = useState<ReminderActivity | "" | null>(null);
  const [seasonPick, setSeasonPick] = useState<ReminderSeason | null>(null);
  const [notKept, setNotKept] = useState(false);

  const chosenActivity = activityPick ?? activity;
  const derivedSeason = seasonOfDate(date);
  const season = seasonPick ?? derivedSeason ?? seasonOfDate(today()) ?? "ete-automne";
  const lines = reminderLines(chosenActivity, season, glacier);
  const done = lines.filter((line) => ticked.includes(line.id)).length;
  const hint = reminderHint(chosenActivity, derivedSeason, seasonPick !== null, activityPick === null && activity !== "");

  const toggle = (id: string) => {
    const next = { outing: outingKey, ticked: toggleTicked(ticked, id) };
    setStored(next);
    setNotKept(!kept(next));
  };

  return (
    <section aria-labelledby={titled ? "reminder-title" : undefined} aria-label={titled ? undefined : frRappel.title} className="stack">
      {titled && <h2 id="reminder-title">{frRappel.title}</h2>}
      <div className="fields">
        <div className="field">
          <label>
            <span>{frRappel.activity}</span>
            <select value={chosenActivity} onChange={(event) => setActivityPick(event.target.value as ReminderActivity | "")}>
              <option value="">{frRappel.noActivity}</option>
              {REMINDER_ACTIVITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
        </div>
        <div className="field">
          <label>
            <span>{frRappel.season}</span>
            <select value={season} onChange={(event) => setSeasonPick(event.target.value as ReminderSeason)}>
              {REMINDER_SEASONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
        </div>
      </div>
      {hint && <p className="hint">{hint}</p>}
      <p className="hint">{frRappel.note}</p>
      {reminderNotes(chosenActivity, season, glacier).map((note) => <p key={note} className="hint">{note}</p>)}
      {glacier && (
        <p className="hint">
          {frRappel.glacierSource} <a href={MEMENTO} target="_blank" rel="noopener noreferrer">{frRappel.glacierSourceLink}</a>
        </p>
      )}
      <div className="row">
        <button type="button" className="button" data-tone="valide" onClick={() => onChange(addReminder(items, lines))}>{frRappel.add}</button>
      </div>
      {notKept && <p role="alert" className="notice notice-warn">{frRappel.notKept}</p>}
      <ul className="checks checklist reminder-lines" aria-label="Lignes du rappel">
        {lines.map((line) => (
          <li key={line.id}>
            <label>
              <input type="checkbox" checked={ticked.includes(line.id)} onChange={() => toggle(line.id)} />
              <span>{line.label}{line.scope && <small className="hint"> {line.scope === "groupe" ? frRappel.group : frRappel.each}</small>}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="hint">{frRappel.count(done, lines.length)}</p>
    </section>
  );
}
