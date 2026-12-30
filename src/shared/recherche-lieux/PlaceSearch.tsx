"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { More } from "@/ui/composants/More";
import { Segmented } from "@/ui/composants/Segmented";
import { checkQuery, type Place, type QueryProblem, type SearchSource } from "@/shared/recherche-lieux/places";
import { searchTexts } from "@/shared/i18n/fr-lieux";
import { placeSearch as t, traceSearch } from "@/shared/i18n/fr-recherche";
import { searchPlaces, type SearchAnswer } from "@/shared/recherche-lieux/place-search";
import { providers } from "@/shared/providers";

const SOURCES = (["ign", "osm"] as const).filter((source) => providers.search[source].enabled);
export const PLACE_SEARCH_ENABLED = SOURCES.length > 0;

type Search =
  | { step: "idle" }
  | { step: "refused"; problem: QueryProblem }
  | { step: "searching" }
  | { step: "found"; query: string; source: SearchSource; answer: SearchAnswer };

/** Lieux seulement : aucun itinéraire n'est demandé ici, et rien ne part avant Entrée ou le bouton. */
export function PlaceSearch({ onPick }: { onPick: (place: Place, source: SearchSource) => void }) {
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
  const pick = (found: Place, from: SearchSource) => {
    setSearch({ step: "idle" });
    onPick(found, from);
  };
  const places = search.step === "found" && search.answer.status === "ok" ? search.answer.places : [];

  return (
    <form className="stack" role="search" onSubmit={submit}>
      <div className="search-line">
        <div className="field">
          <label htmlFor={id}>{t.label}</label>
          <input id={id} type="search" enterKeyHint="search" autoComplete="off" maxLength={200} placeholder={t.example} value={input} onChange={(event) => setInput(event.target.value)} />
        </div>
        <button type="submit" className="button button-primary" disabled={search.step === "searching"}>{traceSearch.submit}</button>
      </div>
      {SOURCES.length > 1 && (
        <div className="meteo-source">
          <Segmented<SearchSource>
            legend={traceSearch.placesFrom} value={source} options={SOURCES.map((value) => ({ value, label: searchTexts.sources[value] }))}
            onChange={(next) => {
              setSource(next);
              if (search.step === "found") void run(next);
            }}
          />
          <More>{searchTexts.sent[source](false)}</More>
        </div>
      )}
      {search.step === "refused" && <p role="alert" className="field-error">{searchTexts.refused[search.problem]}</p>}
      <p role="status" className="hint">
        {search.step === "searching" ? searchTexts.searching : search.step === "found" && search.answer.status === "ok" ? (places.length ? searchTexts.found(places.length) : searchTexts.nothing[search.source](search.query)) : ""}
      </p>
      {search.step === "found" && search.answer.status !== "ok" && <p role="alert" className="notice notice-warn">{search.answer.status === "busy" ? searchTexts.busy : t.failed}</p>}
      {search.step === "found" && search.answer.status === "ok" && search.answer.missing && <p role="alert" className="notice notice-warn">{searchTexts.partial[search.answer.missing]}</p>}
      {search.step === "found" && places.length > 0 && (
        <>
          <ul className="prep-list" aria-label={t.results}>
            {places.map((found) => (
              <li key={found.id}>
                <button type="button" onClick={() => pick(found, search.source)}>
                  <strong>{found.name}</strong>
                  <span>{[found.kind, found.where].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">{searchTexts.credit[search.source]}</p>
        </>
      )}
    </form>
  );
}
