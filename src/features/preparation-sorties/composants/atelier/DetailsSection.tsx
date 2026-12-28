"use client";

import { AREA_MAX, DAYS_MAX, describeDate, parseDays, type Details } from "@/features/preparation-sorties/logique/sortie/details";
import { ACTIVITIES, type ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";
import { More } from "@/ui/composants/More";
import { frAtelier } from "@/shared/i18n/fr-atelier";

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
  const date = describeDate(details.date, today());
  const wrongDays = parseDays(details.days) === null;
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
      <div className="field field-tip-host">
        <label>
          <span>{frAtelier.details.area}</span>
          <input type="text" autoComplete="off" maxLength={AREA_MAX} value={details.area} onChange={(event) => onChange({ ...details, area: event.target.value })} />
        </label>
        <span className="field-tip"><More label="Massif, vallée ou sommet">{frAtelier.details.areaHelp}</More></span>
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
      {date?.past && <p className="notice notice-warn">{frAtelier.details.pastDate}</p>}
    </section>
  );
}
