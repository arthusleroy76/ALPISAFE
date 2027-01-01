"use client";

import { PublicCredits } from "@/features/itineraires/composants/PublicCredits";
import type { Routes } from "@/features/itineraires/composants/useRoutes";
import type { RoutesList } from "@/features/itineraires/donnees/routes";
import type { RouteSummary } from "@/features/itineraires/logique/c2c";
import { applyFilters } from "@/features/itineraires/logique/filters";
import { officialCredits } from "@/features/itineraires/logique/official-sets";
import { MAX_PER_SOURCE, modifiedLabel, shortList, sourceDay } from "@/features/itineraires/logique/routes";
import { GRADE_ORDER, SCALES } from "@/features/itineraires/logique/scale-order";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { fr } from "@/shared/i18n/fr";
import { placeTexts } from "@/shared/i18n/fr-lieu-date";
import { frFiltres } from "@/shared/i18n/fr-filtres";
import { pageUrlOf } from "@/shared/validation/links";
import { ZoneFilters } from "./ZoneFilters";
import "./zone.css";

const t = placeTexts;
const ZONE_SHOWN = 12;

/** « Ski : globale » s'écrit « Ski, globale » devant sa valeur : un seul deux-points par cotation. */
const scaleName = (scale: string) => (Object.hasOwn(SCALES, scale) ? SCALES[scale].name.replace(" : ", ", ") : scale);
/** Toutes les cotations, sous le nom de leur échelle et mot pour mot. */
const graded = ({ grades }: RouteSummary) =>
  grades.map(({ scale, value }) => `${scaleName(scale)} : ${value}`).join(" ; ") || frFiltres.unrated;

/** `answer` absent : la demande est en route, seule la ligne d'état attend d'être remplie. */
export default function ZoneList({ answer, routes, onPick }: { answer: RoutesList | null; routes: Routes; onPick: (route: RouteSummary) => void }) {
  const { filters, setFilters, filtersOpen, setFiltersOpen } = routes;
  const received = answer?.routes ?? [];
  const result = applyFilters(received, filters, GRADE_ORDER);
  const zone = shortList(result.shown, ZONE_SHOWN);
  const passing = result.shown.length;
  const total = received.length;
  const state = !total ? ""
    : !result.active.length ? (total > zone.length ? t.zoneCut(zone.length, total) : "")
    : passing ? frFiltres.passing(passing, total, zone.length)
    : total === 1 ? frFiltres.noneOfOne : frRoutesRecherche.filters.none(total);
  return (
    <div className="prep-zone-list">
      <ZoneFilters routes={received} filters={filters} result={result} open={filtersOpen} onToggle={() => setFiltersOpen(!filtersOpen)} onChange={setFilters} />
      <p role="status" className="hint">{state}</p>
      {answer && (
        <>
          <ul className="prep-list">
            {zone.map((found) => (
              <li key={`${found.source}-${found.id}`}>
                <button type="button" onClick={() => onPick(found)}>
                  <strong>{found.name}</strong>
                  <span>{[found.publisher ?? fr.routes.sources[found.source], found.hasGeometry ? t.withTrack : t.withoutTrack, found.source === "off" && found.modified ? modifiedLabel("off", found.id, sourceDay(found.modified)!) : ""].filter(Boolean).join(" · ")}</span>
                  <span>{graded(found)}</span>
                </button>
                {found.source === "c2c" && (
                  <a className="prep-fiche" href={pageUrlOf(found.source, found.id)} target="_blank" rel="noopener" aria-label={`${t.zoneSheet} : ${found.name}`}>{t.zoneSheet}</a>
                )}
              </li>
            ))}
          </ul>
          {answer.swissCut > 0 && <p className="hint">{t.swissCut(answer.swissCut, MAX_PER_SOURCE)}</p>}
          {answer.copies > 0 && <p className="hint">{frRoutesRecherche.copies(answer.copies)}</p>}
          {answer.waysCut && <p className="hint">{frRoutesRecherche.waysCut}</p>}
          <PublicCredits credits={officialCredits(zone)} />
          {zone.length > 0 && <p className="hint">{frRoutesRecherche.credit([...new Set(zone.map((found) => found.source))])}</p>}
        </>
      )}
    </div>
  );
}
