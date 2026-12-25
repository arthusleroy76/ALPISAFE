"use client";

import { useState } from "react";
import { Segmented } from "@/ui/composants/Segmented";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import { isDay } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";
import { useParcours } from "./PrepContext";

const t = fr.prepare.date;
type Mode = keyof typeof t.modes;
/** Une année en cours de frappe (« 0002 ») n'est pas encore une date. */
const settled = (value: string) => value === "" || (isDay(value) && value >= "2000");

export function LieuDate({ outing }: { outing: SavedOuting }) {
  const { update } = useParcours();
  const { date } = outing.details;
  const period = outing.prep?.period ?? null;
  const kept = date ? "day" : period ? "period" : "none";
  const written = `${date}|${period?.from ?? ""}|${period?.to ?? ""}`;
  const fresh = () => ({ written, mode: kept as Mode, date, from: period?.from ?? "", to: period?.to ?? "" });
  const [draft, setDraft] = useState(fresh);
  // La date a changé ailleurs (météo, repli) : les champs la suivent.
  if (draft.written !== written) setDraft(fresh());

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
      {!date && !period && <p className="hint">{t.empty}</p>}
    </div>
  );
}
