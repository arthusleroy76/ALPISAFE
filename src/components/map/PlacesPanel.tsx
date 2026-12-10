"use client";

import { More } from "@/components/ui/More";
import type { ReactNode } from "react";
import { Segmented } from "@/components/ui/Segmented";
import type { Massif } from "@/content/massifs";
import type { Place, SearchSource } from "@/domain/search/places";
import { fr } from "@/i18n/fr";
import { MassifsPanel } from "./MassifsPanel";
import { SEARCH_SOURCES, type PlaceSearch } from "./usePlaceSearch";

function Outcome({ search, onPick }: { search: PlaceSearch; onPick: (place: Place) => void }) {
  const { state, source } = search;
  if (state.step === "refused") return <p role="alert" className="field-error">{fr.search.refused[state.problem]}</p>;
  if (state.step === "busy" || state.step === "failed") return <p role="alert" className="notice">{fr.search[state.step]}</p>;
  return (
    <>
      <p role="status" className="hint">
        {state.step === "searching" && fr.search.searching}
        {state.step === "found" && (state.places.length ? fr.search.found(state.places.length) : fr.search.nothing[source](state.query))}
      </p>
      {state.step === "found" && state.places.length > 0 && (
        <>
          <ul className="places">
            {state.places.map((place) => (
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
      )}
    </>
  );
}

export function PlacesPanel({ search, onPick, onMassif, onAll, refuges, routes, webcams, ski }: {
  search: PlaceSearch;
  onPick: (place: Place) => void;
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
          <More>{fr.search.sent[search.source]}</More>
          <Outcome search={search} onPick={onPick} />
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
