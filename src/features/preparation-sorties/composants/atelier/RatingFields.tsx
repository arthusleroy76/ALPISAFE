"use client";

import { useId } from "react";
import { GRADE_MAX, scaleOf, SOURCE_MAX, sourceAge, YEAR_MAX, type Rating, type RatingView } from "@/features/preparation-sorties/logique/sortie/rating";
import { scalesFor } from "@/features/preparation-sorties/logique/sortie/scales";
import { More } from "@/ui/composants/More";
import { frAtelier } from "@/shared/i18n/fr-atelier";

const LABELS = {
  main: { scale: "Référentiel", grade: "Cotation de ta source", source: "D’où elle vient", year: "Année de la source" },
  variant: { scale: "Référentiel de la variante", grade: "Cotation de la variante", source: "Source de la cotation de la variante", year: "Année de la source de la variante" },
} as const;

/** Les champs d'une cotation recopiée depuis sa source, pour la trace principale ou la variante. */
export function RatingFields({ of, rating, view, thisYear, onChange }: {
  of: keyof typeof LABELS;
  rating: Rating;
  view: RatingView;
  thisYear: number;
  onChange: (rating: Rating) => void;
}) {
  const id = useId();
  const labels = LABELS[of];
  const choices = scalesFor(rating.activity);
  const { scale } = view;
  const badYear = rating.year.trim() !== "" && sourceAge(rating.year, thisYear) === null;
  return (
    <>
      {choices.length ? (
        <div className="field">
          <label>
            <span>{labels.scale}</span>
            <select value={scale?.id ?? ""} onChange={(event) => onChange({ ...rating, scale: scaleOf(rating.activity, event.target.value) })}>
              <option value="">{frAtelier.rating.noScale}</option>
              {choices.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
        </div>
      ) : (
        <p className="hint">{frAtelier.rating.pickActivity}</p>
      )}
      <div className="field">
        <label>
          <span>{labels.grade}</span>
          <input type="text" value={rating.grade} maxLength={GRADE_MAX} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-describedby={scale ? `${id}-writing` : undefined} onChange={(event) => onChange({ ...rating, grade: event.target.value })} />
        </label>
      </div>
      {scale && <p id={`${id}-writing`} className="hint">S’écrit : {scale.writing}</p>}
      <div className="field">
        <label>
          <span>{labels.source}</span>
          <input type="text" value={rating.source} maxLength={SOURCE_MAX} placeholder="Topo, guide, club, site" onChange={(event) => onChange({ ...rating, source: event.target.value })} />
        </label>
      </div>
      <div className="field field-tip-host">
        <span className="field-tip"><More label="Âge de la source">{frAtelier.rating.age}</More></span>
        <label>
          <span>{labels.year}</span>
          <input type="text" inputMode="numeric" value={rating.year} maxLength={YEAR_MAX} autoComplete="off" aria-invalid={badYear} aria-describedby={badYear ? `${id}-year` : undefined} onChange={(event) => onChange({ ...rating, year: event.target.value })} />
        </label>
        {badYear && <p id={`${id}-year`} role="alert" className="field-error">{frAtelier.rating.badYear}</p>}
      </div>
    </>
  );
}
