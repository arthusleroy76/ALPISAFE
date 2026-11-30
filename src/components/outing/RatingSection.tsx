"use client";

import { ACTIVITIES, describeRating, GRADE_MAX, SOURCE_MAX, type ActivityId, type Rating } from "@/domain/outing/rating";

export function RatingSection({ rating, onChange }: { rating: Rating; onChange: (rating: Rating) => void }) {
  const shown = describeRating(rating);
  return (
    <section aria-labelledby="rating-title" className="stack">
      <h2 id="rating-title">Cotation</h2>
      <div className="result" data-testid="rating">
        <p><strong>{shown.title}</strong></p>
        <p className="hint">{shown.note}</p>
      </div>
      <div className="fields">
        <div className="field">
          <label>
            <span>Activité</span>
            <select value={rating.activity} onChange={(event) => onChange({ ...rating, activity: event.target.value as ActivityId | "" })}>
              <option value="">Non précisée</option>
              {ACTIVITIES.map((activity) => <option key={activity.id} value={activity.id}>{activity.label}</option>)}
            </select>
          </label>
        </div>
        <div className="field">
          <label>
            <span>Cotation de ta source</span>
            <input type="text" value={rating.grade} maxLength={GRADE_MAX} autoComplete="off" onChange={(event) => onChange({ ...rating, grade: event.target.value })} />
          </label>
        </div>
      </div>
      <div className="field">
        <label>
          <span>D’où elle vient</span>
          <input type="text" value={rating.source} maxLength={SOURCE_MAX} placeholder="Topo, guide, club, site : avec sa date" onChange={(event) => onChange({ ...rating, source: event.target.value })} />
        </label>
      </div>
      <p className="hint">AlpiSafe ne vérifie pas les cotations et ne leur donne aucune couleur.</p>
    </section>
  );
}
