"use client";

import { useState } from "react";
import { buildIcs, morningTime, reminderProblem, type AgendaEvent, type Reminder } from "@/features/agenda/logique/ics";
import { fileSlug } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { frDonner as t } from "@/shared/i18n/fr-donner";
import { downloadFile } from "@/shared/stockage/files";

/** Après les parutions du soir des bulletins : choix d'AlpiSafe, que la personne change. */
const EVE = "18:00";

function Remind({ label, timeLabel, value, onChange }: { label: string; timeLabel: string; value: { on: boolean; time: string }; onChange: (next: { on: boolean; time: string }) => void }) {
  return (
    <>
      <div className="checks">
        <label><input type="checkbox" checked={value.on} onChange={(change) => onChange({ ...value, on: change.target.checked })} /> {label}</label>
      </div>
      {value.on && (
        <div className="field">
          <label>
            {timeLabel}
            <input type="time" value={value.time} onChange={(change) => onChange({ ...value, time: change.target.value })} />
          </label>
        </div>
      )}
    </>
  );
}

/** Le fichier `.ics` est fait sur l'appareil ; l'application d'agenda l'ouvre. */
export function AgendaAdd({ event }: { event: Omit<AgendaEvent, "reminders"> }) {
  const [eve, setEve] = useState({ on: false, time: EVE });
  const [morning, setMorning] = useState({ on: false, time: morningTime(event.start) });
  const [refused, setRefused] = useState("");
  const problem = (kind: Reminder["kind"], time: string) => reminderProblem(kind, event.day, time, event.start, new Date());
  // Proposé tant que son heure de départ choisie par AlpiSafe n'est pas derrière.
  const eveOffered = problem("veille", EVE) !== "passe";
  const morningOffered = !!event.start && problem("matin", morningTime(event.start)) !== "passe";
  const create = () => {
    const reminders: Reminder[] = [
      ...(eve.on ? [{ kind: "veille" as const, time: eve.time, title: t.eveTitle(event.title), text: t.eveText }] : []),
      ...(morning.on ? [{ kind: "matin" as const, time: morning.time, title: t.morningTitle, text: t.morningText }] : []),
    ];
    const found = reminders.map(({ kind, time }) => problem(kind, time)).find(Boolean);
    setRefused(found ? (found === "vide" ? t.noTime : t.pastTime) : "");
    if (found) return;
    const text = buildIcs({ ...event, reminders }, new Date());
    downloadFile(new File([text], `alpisafe-${fileSlug(event.title)}.ics`, { type: "text/calendar" }));
  };
  return (
    <details className="more">
      <summary className="button button-quiet button-petit">{t.agenda}</summary>
      <div className="stack">
        {eveOffered ? <Remind label={t.eve} timeLabel={t.eveTime} value={eve} onChange={setEve} /> : <p className="hint">{t.evePast}</p>}
        {event.start && (morningOffered ? <Remind label={t.morning} timeLabel={t.morningTime} value={morning} onChange={setMorning} /> : <p className="hint">{t.morningPast}</p>)}
        {(eveOffered || morningOffered) && <p className="hint">{t.chosen}</p>}
        <p className="hint">{t.limits}</p>
        <p><button type="button" className="button" data-tone="valide" onClick={create}>{t.create}</button></p>
        {refused && <p role="alert" className="notice notice-warn">{refused}</p>}
      </div>
    </details>
  );
}
