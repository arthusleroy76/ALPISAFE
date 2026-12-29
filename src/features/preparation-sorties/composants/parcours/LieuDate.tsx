"use client";

import { useState } from "react";
import { Segmented } from "@/ui/composants/Segmented";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { withDays, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import { isDay } from "@/features/preparation-sorties/logique/parcours/prep";
import { DAYS_MAX, parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { fr } from "@/shared/i18n/fr";
import { useParcours } from "./PrepContext";

const t = fr.prepare.date;
type Mode = keyof typeof t.modes;
/** Une année en cours de frappe (« 0002 ») n'est pas encore une date. */
const settled = (value: string) => value === "" || (isDay(value) && value >= "2000");

export function LieuDate({ outing }: { outing: SavedOuting }) {
  const { update } = useParcours();
  const { date, days } = outing.details;
  const wrongDays = parseDays(days) === null;
  const period = outing.prep?.period ?? null;
  const kept = date ? "day" : period ? "period" : "none";
  const written = `${date}|${period?.from ?? ""}|${period?.to ?? ""}`;
  const fresh = () => ({ written, mode: kept as Mode, date, from: period?.from ?? "", to: period?.to ?? "" });
  const [draft, setDraft] = useState(fresh);
  // La date a changé ailleurs (météo, repli) : les champs la suivent.
  if (draft.written !== written) setDraft(fresh());
  // Montré une fois, le champ des jours reste : le vider pour le retaper ne l'enlève pas sous les doigts.
  const [daysShown, setDaysShown] = useState(false);
  if (!daysShown && ((draft.mode === "day" && date) || days.trim())) setDaysShown(true);

  const choose = (mode: Mode) => {
    setDraft({ ...draft, mode });
    if (mode === "none") update((now) => withWhen(now, null));
  };
  const typeDay = (value: string) => {
    setDraft({ ...draft, date: value });
    if (settled(value)) update((now) => withWhen(now, value ? { date: value } : null));
  };
  const typePeriod = (from: string, to: string) => {
    setDraft({ ...draft, from, to });
    if (from && to && settled(from) && settled(to) && from <= to) update((now) => withWhen(now, { period: { from, to } }));
  };

  return (
    <div className="prep-date" id="date">
      <h2 className="prep-kicker">{t.legend}</h2>
      <Segmented<Mode> legend={t.legend} value={draft.mode} onChange={choose} options={(["day", "period", "none"] as const).map((value) => ({ value, label: t.modes[value] }))} />
      {draft.mode === "day" && (
        <div className="field">
          <label>{t.day}<input type="date" value={draft.date} onChange={(event) => typeDay(event.target.value)} /></label>
        </div>
      )}
      {draft.mode === "period" && (
        <div className="fields">
          <div className="field"><label>{t.from}<input type="date" value={draft.from} onChange={(event) => typePeriod(event.target.value, draft.to)} /></label></div>
          <div className="field"><label>{t.to}<input type="date" value={draft.to} min={draft.from} onChange={(event) => typePeriod(draft.from, event.target.value)} /></label></div>
          {draft.from && draft.to && draft.from > draft.to && <p role="alert" className="field-error">{t.order}</p>}
        </div>
      )}
      {/* Déjà noté, il reste visible sans jour choisi : il change l'horaire. */}
      {daysShown && (
        <div className="field">
          <label>{t.days}<input type="text" inputMode="numeric" autoComplete="off" maxLength={4} placeholder="1" value={days} aria-invalid={wrongDays} aria-describedby={wrongDays ? "prep-days-wrong" : undefined} onChange={(event) => update((now) => withDays(now, event.target.value))} /></label>
          {wrongDays && <p id="prep-days-wrong" role="alert" className="field-error">{t.daysWrong(DAYS_MAX)}</p>}
        </div>
      )}
      {!date && !period && <p className="hint">{t.empty}</p>}
    </div>
  );
}
