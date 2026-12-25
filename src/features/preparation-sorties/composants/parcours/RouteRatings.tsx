"use client";

import { RiskIcon } from "@/ui/composants/RiskIcon";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { GRADE_SCALES, gradeStep } from "@/features/itineraires/logique/grade-scales";
import { isOld, sourceDay } from "@/features/itineraires/logique/routes";
import { ROUTES_WARNING } from "@/features/itineraires/logique/warning";
import { fr } from "@/shared/i18n/fr";
import { pictoTexts as t } from "@/shared/i18n/fr-pictos";
import type { ParsedGpx } from "@/shared/gpx/types";
import { RouteCredit } from "./RouteCredit";
import { useTrack } from "./useTrack";

/** Sept crans neutres : une difficulté n'est pas un danger, pas de rouge ici. */
function Gauge({ rank, total }: { rank: number; total: number }) {
  const filled = Math.round(((rank - 1) / (total - 1)) * 6) + 1;
  return (
    <span className="risk-gauge">
      <span aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <i key={i} data-on={i < filled || undefined} />)}</span>
      <span className="sr-only">{t.step(rank, total)}</span>
    </span>
  );
}

/**
 * Les cotations de la fiche camptocamp de l'itinéraire gardé, telles qu'écrites.
 * `credit` : sur une page qui ne dit pas l'origine de la trace ailleurs ; elle y est alors dite même sans cotation.
 */
export function RouteRatings({ outing, credit = false, gpx }: { outing: SavedOuting; credit?: boolean; gpx?: ParsedGpx | null }) {
  const origin = useTrack(outing.main?.text ?? null, gpx)?.origin;
  if (origin?.source !== "c2c") return null;
  const rated = origin.grades.length > 0;
  if (!rated && !credit) return null;
  const modified = sourceDay(origin.modified);
  const copied = sourceDay(origin.copied);
  return (
    <section className="risk-ratings" aria-labelledby="risk-ratings-title">
      <h2 id="risk-ratings-title">{rated ? t.ratings : t.unratedTitle}</h2>
      {rated ? (
        <ul>
          {origin.grades.map(({ scale, value }) => {
            const known = Object.hasOwn(GRADE_SCALES, scale) ? GRADE_SCALES[scale] : null;
            const step = gradeStep(scale, value);
            return (
              <li key={scale}>
                <RiskIcon name={known?.icon} />
                <b>{value}</b>
                <span>{known?.name ?? scale}</span>
                {step && <Gauge {...step} />}
                {known && <small>{known.meaning}</small>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{t.unrated}</p>
      )}
      {rated && <p className="hint">{t.caveat}</p>}
      {credit && <p className="hint">{ROUTES_WARNING}</p>}
      <p className="hint">
        {modified ? t.modified(modified) : t.undated}
        {isOld(origin.modified, new Date().getFullYear()) && <> (<strong className="pill">{fr.routes.old}</strong>)</>}
        {copied && `, ${t.copied(copied)}`}. <a href={origin.licence.attributionUrl} target="_blank" rel="noopener">{fr.routes.attribution.c2c}</a>. <a href={origin.pageUrl} target="_blank" rel="noopener">{t.sheet}</a>
      </p>
      {credit && <RouteCredit origin={origin} />}
    </section>
  );
}
