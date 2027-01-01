"use client";

import type { RouteOrigin } from "@/shared/gpx/types";
import { describeRating, type Rating } from "@/features/preparation-sorties/logique/sortie/rating";
import { More } from "@/ui/composants/More";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { fr } from "@/shared/i18n/fr";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { GradeGauges } from "./GradeGauges";
import { RatingFields } from "./RatingFields";

/** Les cotations que la source indique : rappelées, jamais recopiées dans les champs. */
export function GradesReminder({ origin }: { origin?: RouteOrigin }) {
  if (origin?.source !== "c2c" || origin.grades.length === 0) return null;
  return <p className="notice">{frRoutesRecherche.gradesReminder(origin.grades.map((g) => fr.routes.grade(g.value, g.scale)).join(" ; "))}</p>;
}

export function RatingSection({ rating, origin, onChange }: {
  rating: Rating;
  /** Provenance de la trace : les cotations de camptocamp sont rappelées, jamais recopiées dans les champs. */
  origin?: RouteOrigin;
  onChange: (rating: Rating) => void;
}) {
  const thisYear = new Date().getFullYear();
  const shown = describeRating(rating, thisYear);
  const { scale } = shown;
  return (
    <section aria-labelledby="rating-title" className="stack">
      <h2 id="rating-title">Cotation</h2>
      <div className="result" data-testid="rating">
        {/* Bord en tirets tant qu'aucun degré n'est reconnu : « non coté » ou « à vérifier ». */}
        <p><strong className="grade" data-state={shown.gauges ? "plein" : "vide"}>{shown.title}</strong></p>
        {shown.gauges && <div><GradeGauges gauges={shown.gauges} /></div>}
        {shown.meaning && <p>{shown.meaning}</p>}
        <p className="hint">{shown.note}</p>
      </div>
      {shown.warning && <p role="status" className="notice notice-warn">{shown.warning}</p>}
      {shown.old && <p className="notice notice-warn">{shown.old}</p>}
      <GradesReminder origin={origin} />
      <RatingFields of="main" rating={rating} view={shown} thisYear={thisYear} onChange={onChange} />
      {scale && (
        <div className="scale" role="group" aria-label="Le référentiel">
          <p><strong>{scale.name}</strong></p>
          <p className="hint">{scale.publisher}, {scale.dated}. Consulté le {scale.checkedOn}.</p>
          <p>{scale.summary}</p>
          <p>{scale.limits}</p>
          {scale.degrees.length > 0 && (
            <details>
              <summary>{frAtelier.rating.allDegrees}</summary>
              <dl>
                {scale.degrees.map((degree) => (
                  <div key={degree.code}><dt>{degree.code}</dt><dd>{degree.meaning}</dd></div>
                ))}
              </dl>
            </details>
          )}
          <a href={scale.url} target="_blank" rel="noreferrer">{frAtelier.rating.read}</a>
          <p className="hint">{frAtelier.rating.summarised}</p>
        </div>
      )}
      <p className="hint">{frAtelier.rating.unchecked} <More label="Cotation">{frAtelier.rating.compareNote}</More></p>
    </section>
  );
}
