"use client";

import { Icon } from "@/components/ui/Icon";
import { More } from "@/components/ui/More";
import { Segmented } from "@/components/ui/Segmented";
import type { RouteSummary } from "@/domain/routes/c2c";
import { activityIconOf } from "@/domain/routes/activity-icon";
import type { Place, SearchSource } from "@/domain/search/places";
import { fr } from "@/i18n/fr";
import { traceSearch as t } from "@/i18n/fr-recherche";
import { providers } from "@/providers";
import { SEARCH_SOURCES, type PlaceSearch } from "./usePlaceSearch";

const C2C_ENABLED = providers.routes.c2c.enabled;
const activitiesOf = (route: RouteSummary) => route.activities.map((a) => fr.routes.activities[a] ?? a.replaceAll("_", " ")).join(", ");

/**
 * Barre unique en tête de l'onglet Trace : lieux (IGN ou Photon) et itinéraires camptocamp par leur nom.
 * Rien ne part avant Entrée ou le bouton.
 */
export function TraceSearch({ search, onPick, onPickRoute, onAround }: {
  search: PlaceSearch;
  onPick: (place: Place) => void;
  onPickRoute: (route: RouteSummary) => void;
  onAround: (place: Place) => void;
}) {
  if (SEARCH_SOURCES.length === 0) return null;
  const { state, source, marked } = search;
  const found = state.step === "found" ? state : null;
  const places = found?.places.status === "ok" ? found.places.places : null;
  const routes = found?.routes?.status === "ok" ? found.routes.routes : null;
  return (
    <form className="search stack trace-search" role="search" onSubmit={(event) => { event.preventDefault(); void search.search(); }}>
      <div className="search-line">
        <div className="field">
          <label>
            {t.label}
            <input type="search" enterKeyHint="search" autoComplete="off" maxLength={200} placeholder={t.placeholder} value={search.input} onChange={(event) => search.setInput(event.target.value)} />
          </label>
        </div>
        <button type="submit" className="button" disabled={state.step === "searching"}>{t.submit}</button>
      </div>
      {SEARCH_SOURCES.length > 1 && (
        <Segmented<SearchSource>
          legend="Où chercher ?" value={search.source} onChange={search.chooseSource}
          options={SEARCH_SOURCES.map((value) => ({ value, label: fr.search.sources[value] }))}
        />
      )}
      <More>{fr.search.sent[source](C2C_ENABLED)}</More>
      {state.step === "refused" && <p role="alert" className="field-error">{fr.search.refused[state.problem]}</p>}
      <p role="status" className="hint">{state.step === "searching" && fr.search.searching}</p>
      {found && (
        <>
          <section aria-labelledby="trace-search-places" className="stack">
            <h3 id="trace-search-places">{t.places}</h3>
            {found.places.status !== "ok" && <p role="alert" className="notice">{fr.search[found.places.status]}</p>}
            {places && (
              <>
                <p role="status" className="hint">{places.length ? fr.search.found(places.length) : fr.search.nothing[source](found.query)}</p>
                {places.length > 0 && (
                  <ul className="places" aria-label={t.places}>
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
                <p className="hint">{fr.search.credit[source]}</p>
              </>
            )}
          </section>
          <section aria-labelledby="trace-search-routes" className="stack">
            <h3 id="trace-search-routes">{t.routes}</h3>
            {found.routes === null && <p className="hint">{t.noRoutesByName}</p>}
            {found.routes && found.routes.status !== "ok" && <p role="alert" className="notice">{fr.search.routes[found.routes.status]}</p>}
            {routes && (
              <>
                <p role="status" className="hint">{routes.length ? fr.search.routes.found(routes.length) : fr.search.routes.nothing(found.query)}</p>
                {routes.length > 0 && (
                  <ul className="places" aria-label={fr.search.routes.list}>
                    {routes.map((route) => (
                      <li key={route.id}>
                        <button type="button" className="route-row" onClick={() => onPickRoute(route)}>
                          <strong className="route-name"><Icon name={activityIconOf(route.activities)} size={18} /> {route.name}</strong>
                          {route.activities.length > 0 && <span>{activitiesOf(route)}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="hint">{fr.search.routes.credit}</p>
              </>
            )}
          </section>
        </>
      )}
      {marked && (
        <div className="notice stack">
          <p>{t.centred(marked.name)}</p>
          <button type="button" className="button" onClick={() => onAround(marked)}>{t.around(marked.name)}</button>
          <p className="hint">{t.aroundNote}</p>
        </div>
      )}
    </form>
  );
}
