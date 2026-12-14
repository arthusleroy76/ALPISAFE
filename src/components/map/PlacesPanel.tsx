"use client";

import { More } from "@/components/ui/More";
import type { ReactNode } from "react";
import { Segmented } from "@/components/ui/Segmented";
import type { Massif } from "@/content/massifs";
import type { RouteSummary } from "@/domain/routes/c2c";
import type { Place, SearchSource } from "@/domain/search/places";
import { fr } from "@/i18n/fr";
import type { RouteNameSearch } from "@/lib/routes";
import { providers } from "@/providers";
import { MassifsPanel } from "./MassifsPanel";
import { SEARCH_SOURCES, type PlaceSearch } from "./usePlaceSearch";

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
      <p className="hint">{fr.search.credit[source]}</p>
    </>
  );
}

/** Groupe « itinéraires camptocamp » : absent dès que camptocamp est coupé (`routes` vaut alors `null`). */
function RoutesList({ routes, onPick }: { routes: RouteNameSearch | null; onPick: (route: RouteSummary) => void }) {
  if (routes === null) return null;
  if (routes.status !== "ok") return <p role="alert" className="notice">{fr.search.routes[routes.status]}</p>;
  if (routes.routes.length === 0) return null;
  return (
    <>
      <ul className="places" aria-label={fr.search.routes.list}>
        {routes.routes.map((route) => (
          <li key={route.id}>
            <button type="button" onClick={() => onPick(route)}>
              <strong>{route.name}</strong>
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">{fr.search.routes.credit}</p>
    </>
  );
}

function Outcome({ search, onPick, onPickRoute }: { search: PlaceSearch; onPick: (place: Place) => void; onPickRoute: (route: RouteSummary) => void }) {
  const { state, source } = search;
  if (state.step === "refused") return <p role="alert" className="field-error">{fr.search.refused[state.problem]}</p>;
  const found = state.step === "found" ? state : null;
  const places = found?.places.status === "ok" ? found.places.places : null;
  const routes = found?.routes?.status === "ok" ? found.routes.routes : null;
  return (
    <>
      <p role="status" className="hint">
        {state.step === "searching" && fr.search.searching}
        {found && places && (places.length ? fr.search.found(places.length) : fr.search.nothing[source](found.query))}
      </p>
      {found && found.places.status !== "ok" && <p role="alert" className="notice">{fr.search[found.places.status]}</p>}
      {places && <PlacesList places={places} source={source} onPick={onPick} />}
      <p role="status" className="hint">
        {found && routes && (routes.length ? fr.search.routes.found(routes.length) : fr.search.routes.nothing(found.query))}
      </p>
      {found && <RoutesList routes={found.routes} onPick={onPickRoute} />}
    </>
  );
}

export function PlacesPanel({ search, onPick, onPickRoute, onMassif, onAll, refuges, routes, webcams, ski }: {
  search: PlaceSearch;
  onPick: (place: Place) => void;
  /** Un itinéraire camptocamp trouvé par son nom : ouvre la même fiche que la liste « autour du centre ». */
  onPickRoute: (route: RouteSummary) => void;
  onMassif: (massif: Massif) => void;
  onAll: () => void;
  /** Section des refuges, absente quand la source est coupée. */
  refuges?: ReactNode;
  /** Section des itinéraires en ligne, absente quand les deux sources sont coupées. */
  routes?: ReactNode;
  /** Section des webcams, absente sans clé Windy. */
  webcams?: ReactNode;
  /** Domaines skiables d'OpenStreetMap, absents quand Overpass est coupé. */
  ski?: ReactNode;
}) {
  return (
    <div className="stack">
      {SEARCH_SOURCES.length > 0 && (
        <form className="search stack" role="search" onSubmit={(event) => { event.preventDefault(); void search.search(); }}>
          <h2>Chercher un lieu</h2>
          {SEARCH_SOURCES.length > 1 && (
            <Segmented<SearchSource>
              legend="Où chercher ?" value={search.source} onChange={search.chooseSource}
              options={SEARCH_SOURCES.map((value) => ({ value, label: fr.search.sources[value] }))}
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
          <p className="hint">{fr.search.lead[search.source]}</p>
          <More>{fr.search.sent[search.source](C2C_ENABLED)}</More>
          <Outcome search={search} onPick={onPick} onPickRoute={onPickRoute} />
          {search.marked && (
            <div className="notice">
              <p>{fr.search.marked(search.marked.name)}</p>
              <button type="button" className="button button-quiet" onClick={() => search.mark(null)}>Retirer le repère</button>
            </div>
          )}
        </form>
      )}
      {refuges}
      {routes}
      {webcams}
      {ski}
      <section aria-labelledby="massifs-title" className="stack">
        <h2 id="massifs-title">Massifs</h2>
        <MassifsPanel onSelect={onMassif} onAll={onAll} />
      </section>
    </div>
  );
}
