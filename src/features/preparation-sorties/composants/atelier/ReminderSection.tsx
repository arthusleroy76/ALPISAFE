"use client";

import { useState } from "react";
import { addReminder, parseTicked, REMINDER_ACTIVITIES, REMINDER_SEASONS, reminderHint, reminderLines, seasonOfDate, toggleTicked, type ReminderActivity, type ReminderSeason } from "@/features/preparation-sorties/logique/sortie/reminder";
import type { Item } from "@/features/preparation-sorties/logique/sortie/checklist";
import type { ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { today } from "@/features/climat-glaciers/useGlaciers";

const KEY = "alpisafe.rappel-checklist";

/** La mémoire de secours cache un refus : on relit le stockage pour ne pas annoncer des cases gardées à tort. */
const kept = (ticked: string[]) => {
  try {
    return window.localStorage.getItem(KEY) === JSON.stringify(ticked);
  } catch {
    return false;
  }
};

export function ReminderSection({ items, activity, date, onChange, titled = true, glacier = false }: {
  items: Item[];
  activity: ActivityId | "";
  date: string;
  onChange: (items: Item[]) => void;
  /** `false` : le titre est déjà celui du repli qui contient ce bloc. */
  titled?: boolean;
  /** Un glacier a été lu sous la trace. */
  glacier?: boolean;
}) {
  const [ticked, setTicked] = useStoredValue(KEY, parseTicked);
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
    const next = toggleTicked(ticked, id);
    setTicked(next);
    setNotKept(!kept(next));
  };

  return (
    <section aria-labelledby={titled ? "reminder-title" : undefined} aria-label={titled ? undefined : frAtelier.reminder.title} className="stack">
      {titled && <h2 id="reminder-title">{frAtelier.reminder.title}</h2>}
      <div className="fields">
        <div className="field">
          <label>
            <span>{frAtelier.reminder.activity}</span>
            <select value={chosenActivity} onChange={(event) => setActivityPick(event.target.value as ReminderActivity | "")}>
              <option value="">{frAtelier.reminder.noActivity}</option>
              {REMINDER_ACTIVITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
        </div>
        <div className="field">
          <label>
            <span>{frAtelier.reminder.season}</span>
            <select value={season} onChange={(event) => setSeasonPick(event.target.value as ReminderSeason)}>
              {REMINDER_SEASONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
        </div>
      </div>
      {hint && <p className="hint">{hint}</p>}
      <p className="hint">{frAtelier.reminder.note}</p>
      {glacier && <p className="hint">{frAtelier.reminder.glacier}</p>}
      <div className="row">
        <button type="button" className="button" onClick={() => onChange(addReminder(items, lines))}>{frAtelier.reminder.add}</button>
      </div>
      {notKept && <p role="alert" className="notice notice-warn">{frAtelier.reminder.notKept}</p>}
      <ul className="checks checklist reminder-lines" aria-label="Lignes du rappel">
        {lines.map((line) => (
          <li key={line.id}>
            <label>
              <input type="checkbox" checked={ticked.includes(line.id)} onChange={() => toggle(line.id)} />
              <span>{line.label}{line.scope && <small className="hint"> · {line.scope === "groupe" ? frAtelier.reminder.group : frAtelier.reminder.each}</small>}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="hint">{frAtelier.reminder.count(done, lines.length)}</p>
    </section>
  );
}
