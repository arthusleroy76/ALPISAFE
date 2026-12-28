import { useRef, useState } from "react";
import { checkQuery, type Place, type QueryProblem, type SearchSource } from "@/shared/recherche-lieux/places";
import { searchPlaces, type SearchAnswer } from "@/shared/recherche-lieux/place-search";
import type { RouteNameSearch } from "@/features/itineraires/donnees/routes";
import { lazyRoutes } from "@/features/itineraires/donnees/routes-lazy";
import { providers } from "@/shared/providers";

export type SearchState =
  | { step: "idle" }
  | { step: "refused"; problem: QueryProblem }
  | { step: "searching" }
  /** `routes` : `null` seulement quand camptocamp est coupé, auquel cas rien ne lui est demandé. */
  | { step: "found"; query: string; places: SearchAnswer; routes: RouteNameSearch | null };

export const SEARCH_SOURCES = (["ign", "osm"] as const).filter((source) => providers.search[source].enabled);
const C2C_ENABLED = providers.routes.c2c.enabled;

/** Rien n'est gardé après la page : ni les recherches ni le repère. */
export function usePlaceSearch() {
  const [source, setSource] = useState<SearchSource>(SEARCH_SOURCES[0] ?? "ign");
  const [input, setInput] = useState("");
  const [state, setState] = useState<SearchState>({ step: "idle" });
  const [marked, setMarked] = useState<Place | null>(null);
  const [routesClient] = useState(() => lazyRoutes());
  /** Réponses déjà reçues : la même recherche n'est pas renvoyée au fournisseur de lieux. */
  const known = useRef(new Map<string, Place[]>());
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef(0);

  /** Changer de source après une recherche la relance aussitôt : les résultats affichés suivent toujours le choix visible. */
  const chooseSource = (next: SearchSource) => {
    latest.current += 1;
    setSource(next);
    if (state.step === "found") void search(next);
    else setState({ step: "idle" });
  };
  const search = async (from: SearchSource = source) => {
    const checked = checkQuery(input);
    const request = (latest.current += 1);
    if (checked.query === undefined) {
      setState({ step: "refused", problem: checked.error });
      return;
    }
    const { query } = checked;
    const key = `${from}|${query.toLowerCase()}`;
    const cachedPlaces = known.current.get(key);
    setState({ step: "searching" });
    // Les deux parts au clic sur « Chercher », jamais pendant la frappe : jamais l'une sans l'autre.
    const [places, routes] = await Promise.all([
      cachedPlaces ? Promise.resolve<SearchAnswer>({ status: "ok", places: cachedPlaces }) : searchPlaces(from, query),
      C2C_ENABLED ? routesClient.search(query, "") : Promise.resolve(null),
    ]);
    // Une réponse partielle n'est pas gardée : relancer redemande le massif manquant.
    if (places.status === "ok" && !places.missing) known.current.set(key, places.places);
    if (request !== latest.current) return;
    setState({ step: "found", query, places, routes });
  };

  return { source, chooseSource, input, setInput, state, search, marked, mark: setMarked };
}

export type PlaceSearch = ReturnType<typeof usePlaceSearch>;
