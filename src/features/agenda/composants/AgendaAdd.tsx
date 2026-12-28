"use client";

import { useState } from "react";
import { buildIcs, morningTime, type AgendaEvent, type Reminder } from "@/features/agenda/logique/ics";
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
  const create = () => {
    const reminders: Reminder[] = [
      ...(eve.on ? [{ kind: "veille" as const, time: eve.time, title: t.eveTitle(event.title), text: t.eveText }] : []),
      ...(morning.on ? [{ kind: "matin" as const, time: morning.time, title: t.morningTitle, text: t.morningText }] : []),
    ];
    const text = buildIcs({ ...event, reminders }, new Date());
    downloadFile(new File([text], `alpisafe-${fileSlug(event.title)}.ics`, { type: "text/calendar" }));
  };
  return (
    <details className="more">
      <summary>{t.agenda}</summary>
      <div className="stack">
        <Remind label={t.eve} timeLabel={t.eveTime} value={eve} onChange={setEve} />
        {event.start && <Remind label={t.morning} timeLabel={t.morningTime} value={morning} onChange={setMorning} />}
        <p className="hint">{t.chosen}</p>
        <p className="hint">{t.limits}</p>
        <p><button type="button" className="button" onClick={create}>{t.create}</button></p>
      </div>
    </details>
  );
}
