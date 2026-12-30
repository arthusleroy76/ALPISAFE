"use client";

import { More } from "@/ui/composants/More";
import { Segmented } from "@/ui/composants/Segmented";
import type { RouteSummary } from "@/features/itineraires/logique/c2c";
import type { Place, SearchSource } from "@/shared/recherche-lieux/places";
import { searchTexts } from "@/shared/i18n/fr-lieux";
import type { RouteNameSearch } from "@/features/itineraires/donnees/routes";
import { providers } from "@/shared/providers";
import { SEARCH_SOURCES, type PlaceSearch } from "@/shared/recherche-lieux/usePlaceSearch";

const C2C_ENABLED = providers.routes.c2c.enabled;

/** Groupe « lieux » : IGN ou OpenStreetMap. */
function PlacesList({ places, source, onPick }: { places: Place[]; source: SearchSource; onPick: (place: Place) => void }) {
  if (places.length === 0) return null;
  return (
    <>
      <ul className="places">
        {places.map((place) => (
          <li key={place.id}>
            <button type="button" onClick={() => onPick(place)}>
              <strong>{place.name}</strong>
              <span>{[place.kind, place.where].filter(Boolean).join(" · ")}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">{searchTexts.credit[source]}</p>
    </>
  );
}

/** Groupe « itinéraires camptocamp » : absent dès que camptocamp est coupé (`routes` vaut alors `null`). */
function RoutesList({ routes, onPick }: { routes: RouteNameSearch | null; onPick: (route: RouteSummary) => void }) {
  if (routes === null) return null;
  if (routes.status !== "ok") return <p role="alert" className="notice">{searchTexts.routes[routes.status]}</p>;
  if (routes.routes.length === 0) return null;
  return (
    <>
      <ul className="places" aria-label={searchTexts.routes.list}>
        {routes.routes.map((route) => (
          <li key={route.id}>
            <button type="button" onClick={() => onPick(route)}>
              <strong>{route.name}</strong>
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">{searchTexts.routes.credit}</p>
    </>
  );
}

function Outcome({ search, onPick, onPickRoute }: { search: PlaceSearch; onPick: (place: Place) => void; onPickRoute: (route: RouteSummary) => void }) {
  const { state, source } = search;
  if (state.step === "refused") return <p role="alert" className="field-error">{searchTexts.refused[state.problem]}</p>;
  const found = state.step === "found" ? state : null;
  const places = found?.places.status === "ok" ? found.places.places : null;
  const routes = found?.routes?.status === "ok" ? found.routes.routes : null;
  return (
    <>
      <p role="status" className="hint">
        {state.step === "searching" && searchTexts.searching}
        {found && places && (places.length ? searchTexts.found(places.length) : searchTexts.nothing[source](found.query))}
      </p>
      {found && found.places.status !== "ok" && <p role="alert" className="notice">{searchTexts[found.places.status]}</p>}
      {found && found.places.status === "ok" && found.places.missing && <p role="alert" className="notice">{searchTexts.partial[found.places.missing]}</p>}
      {places && <PlacesList places={places} source={source} onPick={onPick} />}
      <p role="status" className="hint">
        {found && routes && (routes.length ? searchTexts.routes.found(routes.length) : searchTexts.routes.nothing(found.query))}
      </p>
      {found && <RoutesList routes={found.routes} onPick={onPickRoute} />}
    </>
  );
}

export function PlacesPanel({ search, onPick, onPickRoute }: {
  search: PlaceSearch;
  onPick: (place: Place) => void;
  /** Un itinéraire camptocamp trouvé par son nom : ouvre la même fiche que la liste « autour du centre ». */
  onPickRoute: (route: RouteSummary) => void;
}) {
  if (SEARCH_SOURCES.length === 0) return null;
  return (
    <form className="search stack" role="search" onSubmit={(event) => { event.preventDefault(); void search.search(); }}>
      <h2 className="sr-only">Chercher un lieu</h2>
      {SEARCH_SOURCES.length > 1 && (
        <Segmented<SearchSource>
          legend="Où chercher ?" value={search.source} onChange={search.chooseSource}
          options={SEARCH_SOURCES.map((value) => ({ value, label: searchTexts.sources[value] }))}
        />
      )}
      <div className="search-line">
        <div className="field">
          <label>
            Nom d’un sommet, col, refuge, village
            <input type="search" enterKeyHint="search" autoComplete="off" maxLength={200} value={search.input} onChange={(event) => search.setInput(event.target.value)} />
          </label>
        </div>
        <button type="submit" className="button" disabled={search.state.step === "searching"}>Chercher</button>
      </div>
      <p className="hint">{searchTexts.lead[search.source]} <More>{searchTexts.sent[search.source](C2C_ENABLED)}</More></p>
      <Outcome search={search} onPick={onPick} onPickRoute={onPickRoute} />
      {search.marked && (
        <div className="notice">
          <p>{searchTexts.marked(search.marked.name)}</p>
          <button type="button" className="button button-quiet" data-tone="danger" onClick={() => search.mark(null)}>Retirer le repère</button>
        </div>
      )}
    </form>
  );
}
