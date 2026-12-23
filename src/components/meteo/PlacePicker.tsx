"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { More } from "@/components/ui/More";
import { Segmented } from "@/components/ui/Segmented";
import { MASSIFS } from "@/content/massifs";
import { PLACE_NAME_MAX } from "@/domain/prepare/prep";
import { checkQuery, type Place, type QueryProblem, type SearchSource } from "@/domain/search/places";
import { fr } from "@/i18n/fr";
import { meteoTexts as t } from "@/i18n/fr-meteo";
import { traceSearch } from "@/i18n/fr-recherche";
import { searchPlaces, type SearchAnswer } from "@/lib/place-search";
import { providers } from "@/providers";
import type { MeteoPlace } from "./MeteoShell";

const SOURCES = (["ign", "osm"] as const).filter((source) => providers.search[source].enabled);

type Search =
  | { step: "idle" }
  | { step: "refused"; problem: QueryProblem }
  | { step: "searching" }
  | { step: "found"; query: string; source: SearchSource; answer: SearchAnswer };

/** Lieux seulement : aucun itinéraire n'est demandé ici, et rien ne part avant Entrée ou le bouton. */
function PlaceSearch({ onPick }: { onPick: (place: MeteoPlace) => void }) {
  const id = useId();
  const [source, setSource] = useState<SearchSource>(SOURCES[0] ?? "ign");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState<Search>({ step: "idle" });
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef(0);

  const run = async (from: SearchSource) => {
    const checked = checkQuery(input);
    const request = (latest.current += 1);
    if (checked.query === undefined) {
      setSearch({ step: "refused", problem: checked.error });
      return;
    }
    setSearch({ step: "searching" });
    const answer = await searchPlaces(from, checked.query);
    if (request === latest.current) setSearch({ step: "found", query: checked.query, source: from, answer });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(source);
  };
  const pick = (found: Place) => onPick({ kind: "lieu", name: found.name.slice(0, PLACE_NAME_MAX), lat: found.lat, lng: found.lng });
  const places = search.step === "found" && search.answer.status === "ok" ? search.answer.places : [];

  return (
    <form className="stack" role="search" onSubmit={submit}>
      <div className="search-line">
        <div className="field">
          <label htmlFor={id}>{t.search}</label>
          <input id={id} type="search" enterKeyHint="search" autoComplete="off" maxLength={200} placeholder={t.searchExample} value={input} onChange={(event) => setInput(event.target.value)} />
        </div>
        <button type="submit" className="button button-primary" disabled={search.step === "searching"}>{traceSearch.submit}</button>
      </div>
      {SOURCES.length > 1 && (
        <div className="meteo-source">
          <Segmented<SearchSource>
            legend={traceSearch.placesFrom} value={source} options={SOURCES.map((value) => ({ value, label: fr.search.sources[value] }))}
            onChange={(next) => {
              setSource(next);
              if (search.step === "found") void run(next);
            }}
          />
          <More>{fr.search.sent[source](false)}</More>
        </div>
      )}
      {search.step === "refused" && <p role="alert" className="field-error">{fr.search.refused[search.problem]}</p>}
      <p role="status" className="hint">
        {search.step === "searching" ? fr.search.searching : search.step === "found" && search.answer.status === "ok" ? (places.length ? fr.search.found(places.length) : fr.search.nothing[search.source](search.query)) : ""}
      </p>
      {search.step === "found" && search.answer.status !== "ok" && <p role="alert" className="notice notice-warn">{fr.search[search.answer.status]}</p>}
      {search.step === "found" && search.answer.status === "ok" && search.answer.missing && <p role="alert" className="notice notice-warn">{fr.search.partial[search.answer.missing]}</p>}
      {places.length > 0 && (
        <>
          <ul className="prep-list" aria-label={t.results}>
            {places.map((found) => (
              <li key={found.id}>
                <button type="button" onClick={() => pick(found)}>
                  <strong>{found.name}</strong>
                  <span>{[found.kind, found.where].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">{fr.search.credit[search.step === "found" ? search.source : source]}</p>
        </>
      )}
    </form>
  );
}

export function PlacePicker({ place, onPick }: { place: MeteoPlace | null; onPick: (place: MeteoPlace) => void }) {
  const [changing, setChanging] = useState(false);
  const pick = (next: MeteoPlace) => {
    setChanging(false);
    onPick(next);
  };
  const massif = (slug: string) => {
    const found = MASSIFS.find((item) => item.slug === slug);
    if (found) pick({ kind: "massif", name: found.name, lng: found.center[0], lat: found.center[1] });
  };

  return (
    <div className="stack meteo-place">
      {place && (
        <div className="meteo-chosen">
          <h2>{t.place(place.name)}</h2>
          {!changing && <button type="button" className="prep-link" onClick={() => setChanging(true)}>{t.changePlace}</button>}
        </div>
      )}
      {(!place || changing) && (
        <>
          {SOURCES.length > 0 && <PlaceSearch onPick={pick} />}
          <div className="field">
            <label>
              {t.massif}
              <select value="" onChange={(event) => massif(event.target.value)}>
                <option value="">{t.chooseMassif}</option>
                {MASSIFS.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
              </select>
            </label>
          </div>
        </>
      )}
    </div>
  );
}
