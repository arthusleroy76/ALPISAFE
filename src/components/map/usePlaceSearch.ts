import { useRef, useState } from "react";
import { checkQuery, type Place, type QueryProblem, type SearchSource } from "@/domain/search/places";
import { searchPlaces } from "@/lib/place-search";
import { providers } from "@/providers";

export type SearchState =
  | { step: "idle" }
  | { step: "refused"; problem: QueryProblem }
  | { step: "searching" }
  | { step: "found"; query: string; places: Place[] }
  | { step: "busy" }
  | { step: "failed" };

export const SEARCH_SOURCES = (["ign", "osm"] as const).filter((source) => providers.search[source].enabled);

/** Rien n'est gardé après la page : ni les recherches ni le repère. */
export function usePlaceSearch() {
  const [source, setSource] = useState<SearchSource>(SEARCH_SOURCES[0] ?? "ign");
  const [input, setInput] = useState("");
  const [state, setState] = useState<SearchState>({ step: "idle" });
  const [marked, setMarked] = useState<Place | null>(null);
  /** Réponses déjà reçues : la même recherche n'est pas renvoyée au fournisseur. */
  const known = useRef(new Map<string, Place[]>());
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef(0);

  const chooseSource = (next: SearchSource) => {
    latest.current += 1;
    setSource(next);
    setState({ step: "idle" });
  };
  const search = async () => {
    const checked = checkQuery(input);
    const request = (latest.current += 1);
    if (checked.query === undefined) {
      setState({ step: "refused", problem: checked.error });
      return;
    }
    const { query } = checked;
    const key = `${source}|${query.toLowerCase()}`;
    const cached = known.current.get(key);
    if (cached) {
      setState({ step: "found", query, places: cached });
      return;
    }
    setState({ step: "searching" });
    const answer = await searchPlaces(source, query);
    if (answer.status === "ok") known.current.set(key, answer.places);
    if (request !== latest.current) return;
    setState(answer.status === "ok" ? { step: "found", query, places: answer.places } : { step: answer.status });
  };

  return { source, chooseSource, input, setInput, state, search, marked, mark: setMarked };
}

export type PlaceSearch = ReturnType<typeof usePlaceSearch>;
