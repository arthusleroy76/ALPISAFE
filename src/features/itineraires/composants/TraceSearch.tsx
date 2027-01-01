"use client";

import { useId } from "react";
import { Icon } from "@/ui/composants/Icon";
import { More } from "@/ui/composants/More";
import { Segmented } from "@/ui/composants/Segmented";
import type { RouteSummary } from "@/features/itineraires/logique/c2c";
import { activityIconOf } from "@/features/itineraires/logique/activity-icon";
import type { Place, SearchSource } from "@/shared/recherche-lieux/places";
import { formatElevation } from "@/shared/trace/format";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { fr } from "@/shared/i18n/fr";
import { searchTexts } from "@/shared/i18n/fr-lieux";
import { routeFacts, traceSearch as t } from "@/shared/i18n/fr-recherche";
import { providers } from "@/shared/providers";
import { SEARCH_SOURCES, type PlaceSearch } from "@/shared/recherche-lieux/usePlaceSearch";

const C2C_ENABLED = providers.routes.c2c.enabled;
const activitiesOf = (route: RouteSummary) => route.activities.map((a) => frRoutesRecherche.activities[a] ?? a.replaceAll("_", " ")).join(", ");
/** Ce qui permet de comparer deux lignes : tracé ou non, puis les chiffres que la source donne. */
const figuresOf = (route: RouteSummary) =>
  [
    route.hasGeometry ? t.withTrace : t.noTrace,
    route.heightDiffUp !== null && routeFacts.ascent(formatElevation(route.heightDiffUp)),
    route.elevationMax !== null && routeFacts.elevationMax(formatElevation(route.elevationMax)),
  ].filter(Boolean).join(" · ");

/**
 * Barre unique en tête de « Sortie » : lieux (IGN ou Photon) et itinéraires camptocamp par leur nom.
 * Rien ne part avant Entrée ou le bouton. `resultsHidden` : une fiche est ouverte, les résultats attendent le retour.
 */
export function TraceSearch({ search, resultsHidden = false, onPick, onPickRoute, onAround, label = t.label, placeholder = t.placeholder, helpBeside = false }: {
  search: PlaceSearch;
  resultsHidden?: boolean;
  onPick: (place: Place) => void;
  onPickRoute: (route: RouteSummary) => void;
  onAround: (place: Place) => void;
  label?: string;
  placeholder?: string;
  /** Le « i » à droite du libellé, plutôt que sous le champ. */
  helpBeside?: boolean;
}) {
  const fieldId = useId();
  if (SEARCH_SOURCES.length === 0) return null;
  const { state, source, marked } = search;
  const found = state.step === "found" && !resultsHidden ? state : null;
  const places = found?.places.status === "ok" ? found.places.places : null;
  const routes = found?.routes?.status === "ok" ? found.routes.routes : null;
  const input = <input id={fieldId} type="search" enterKeyHint="search" autoComplete="off" maxLength={200} placeholder={placeholder} value={search.input} onChange={(event) => search.setInput(event.target.value)} />;
  const help = <More>{searchTexts.sent[source](C2C_ENABLED)}</More>;

  return (
    <form className="search stack trace-search" role="search" onSubmit={(event) => { event.preventDefault(); void search.search(); }}>
      {helpBeside && (
        <div className="search-label">
          <label htmlFor={fieldId}>{label}</label>
          {help}
        </div>
      )}
      <div className="search-line">
        <div className="field">
          {helpBeside ? input : (
            <label>
              {label}
              {input}
            </label>
          )}
        </div>
        <button type="submit" className="button button-primary" disabled={state.step === "searching"}>{t.submit}</button>
      </div>
      {!helpBeside && help}
      {state.step === "refused" && <p role="alert" className="field-error">{searchTexts.refused[state.problem]}</p>}
      <p role="status" className="hint">{state.step === "searching" && searchTexts.searching}</p>
      {found && (
        <>
          <section aria-labelledby="trace-search-routes" className="stack results">
            <h3 id="trace-search-routes">{t.routes}</h3>
            {found.routes === null && <p className="hint">{t.noRoutesByName}</p>}
            {found.routes && found.routes.status !== "ok" && <p role="alert" className="notice notice-warn">{searchTexts.routes[found.routes.status]}</p>}
            {routes && (
              <>
                <p role="status" className="hint">{routes.length ? searchTexts.routes.found(routes.length) : searchTexts.routes.nothing(found.query)}</p>
                {routes.length > 0 && (
                  <ul className="places result-rows" aria-label={searchTexts.routes.list}>
                    {routes.map((route) => (
                      <li key={route.id}>
                        <button type="button" className="route-row" data-route={`${route.source}-${route.id}`} onClick={() => onPickRoute(route)}>
                          <strong className="route-name"><Icon name={activityIconOf(route.activities)} size={18} /> {route.name}</strong>
                          {route.activities.length > 0 && <span><span className="pill">{fr.routes.sources[route.source]}</span> · {activitiesOf(route)}</span>}
                          <span>{figuresOf(route)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="hint">{searchTexts.routes.credit}</p>
              </>
            )}
          </section>
          <section aria-labelledby="trace-search-places" className="stack results">
            <h3 id="trace-search-places">{t.places}</h3>
            {SEARCH_SOURCES.length > 1 && (
              <div className="results-source">
                <span className="hint" aria-hidden="true">{t.placesFrom}</span>
                <Segmented<SearchSource>
                  legend={t.placesFrom} value={search.source} onChange={search.chooseSource}
                  options={SEARCH_SOURCES.map((value) => ({ value, label: searchTexts.sources[value] }))}
                />
                <More label={t.placesFrom}>{t.placesFromNote}</More>
              </div>
            )}
            {found.places.status !== "ok" && <p role="alert" className="notice notice-warn">{searchTexts[found.places.status]}</p>}
            {found.places.status === "ok" && found.places.missing && <p role="alert" className="notice notice-warn">{searchTexts.partial[found.places.missing]}</p>}
            {places && (
              <>
                <p role="status" className="hint">{places.length ? searchTexts.found(places.length) : searchTexts.nothing[source](found.query)}</p>
                {places.length > 0 && (
                  <ul className="places result-rows" aria-label={t.places}>
                    {places.map((place) => (
                      <li key={place.id}>
                        <button type="button" onClick={() => onPick(place)}>
                          <strong>{place.name}</strong>
                          <span>{[place.kind, place.where].filter(Boolean).join(" · ")}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="hint">{searchTexts.credit[source]}</p>
              </>
            )}
          </section>
        </>
      )}
      {marked && !resultsHidden && (
        <div className="notice stack">
          <p>{t.centred(marked.name)}</p>
          <button type="button" className="button" onClick={() => onAround(marked)}>{t.around(marked.name)}</button>
          <p className="hint">{t.aroundNote}</p>
        </div>
      )}
    </form>
  );
}
