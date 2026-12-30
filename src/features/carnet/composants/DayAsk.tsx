"use client";

import { useState } from "react";
import { isDay } from "@/features/preparation-sorties/logique/parcours/prep";
import { frCarnet as t } from "@/shared/i18n/fr-carnet";

/** Sans date, avec une période ou avant la date prévue : le jour de la course se demande, au plus tard aujourd'hui. */
export function DayAsk({ title, today, onDay, onCancel }: { title: string; today: string; onDay: (day: string) => void; onCancel: () => void }) {
  const [day, setDay] = useState("");
  return (
    <div className="carnet-ask" role="group" aria-label={t.answer(t.noteDay, title)}>
      <div className="field">
        <label>
          {t.day}
          <input autoFocus type="date" max={today} value={day} onChange={(event) => setDay(event.target.value)} />
        </label>
      </div>
      <button type="button" className="button" data-tone="valide" disabled={!isDay(day) || day > today} onClick={() => onDay(day)}>{t.noteDay}</button>
      <button type="button" className="button button-quiet" data-tone="danger" onClick={onCancel}>{t.keep}</button>
    </div>
  );
}
