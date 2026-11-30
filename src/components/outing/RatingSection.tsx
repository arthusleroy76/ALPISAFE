"use client";

import { describeRating, GRADE_MAX, scaleOf, SOURCE_MAX, type Rating } from "@/domain/outing/rating";
import { scalesFor } from "@/domain/outing/scales";
import { fr } from "@/i18n/fr";

export function RatingSection({ rating, onChange }: { rating: Rating; onChange: (rating: Rating) => void }) {
  const shown = describeRating(rating);
  const choices = scalesFor(rating.activity);
  const { scale } = shown;
  return (
    <section aria-labelledby="rating-title" className="stack">
      <h2 id="rating-title">Cotation</h2>
      <div className="result" data-testid="rating">
        <p><strong>{shown.title}</strong></p>
        {shown.meaning && <p>{shown.meaning}</p>}
        <p className="hint">{shown.note}</p>
      </div>
      {shown.warning && <p role="status" className="notice notice-warn">{shown.warning}</p>}
      {choices.length ? (
        <div className="field">
          <label>
            <span>Référentiel</span>
            <select value={scale?.id ?? ""} onChange={(event) => onChange({ ...rating, scale: scaleOf(rating.activity, event.target.value) })}>
              <option value="">{fr.rating.noScale}</option>
              {choices.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
        </div>
      ) : (
        <p className="hint">{fr.rating.pickActivity}</p>
      )}
      <div className="field">
        <label>
          <span>Cotation de ta source</span>
          <input type="text" value={rating.grade} maxLength={GRADE_MAX} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-describedby={scale ? "rating-writing" : undefined} onChange={(event) => onChange({ ...rating, grade: event.target.value })} />
        </label>
      </div>
      {scale && <p id="rating-writing" className="hint">S’écrit : {scale.writing}</p>}
      <div className="field">
        <label>
          <span>D’où elle vient</span>
          <input type="text" value={rating.source} maxLength={SOURCE_MAX} placeholder="Topo, guide, club, site : avec sa date" onChange={(event) => onChange({ ...rating, source: event.target.value })} />
        </label>
      </div>
      {scale && (
        <div className="scale" role="group" aria-label="Le référentiel">
          <p><strong>{scale.name}</strong></p>
          <p className="hint">{scale.publisher}, {scale.dated}. Consulté le {scale.checkedOn}.</p>
          <p>{scale.summary}</p>
          <p>{scale.limits}</p>
          {scale.degrees.length > 0 && (
            <details>
              <summary>{fr.rating.allDegrees}</summary>
              <dl>
                {scale.degrees.map((degree) => (
                  <div key={degree.code}><dt>{degree.code}</dt><dd>{degree.meaning}</dd></div>
                ))}
              </dl>
            </details>
          )}
          <a href={scale.url} target="_blank" rel="noreferrer">{fr.rating.read}</a>
          <p className="hint">{fr.rating.summarised}</p>
        </div>
      )}
      <p className="hint">{fr.rating.unchecked}</p>
    </section>
  );
}
