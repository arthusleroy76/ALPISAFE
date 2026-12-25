import { mergePlaces, parsePlaces, SEARCH_AREAS, searchUrl, type Place, type SearchArea, type SearchSource } from "@/shared/recherche-lieux/places";
import { providers as configured, type Providers } from "@/shared/providers";

type Failure = { status: "busy" } | { status: "failed" };
/** `missing` : la première zone qui n'a pas répondu ; les lieux ne viennent alors que des autres. */
export type SearchAnswer = { status: "ok"; places: Place[]; missing?: SearchArea } | Failure;

type Options = {
  providers?: Providers["search"];
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

/** Une demande par zone, vers le seul fournisseur choisi, sans témoin ni adresse de page détaillée. */
export async function searchPlaces(source: SearchSource, query: string, options: Options = {}): Promise<SearchAnswer> {
  const { providers = configured.search, fetcher = fetch, timeoutMs = 10_000 } = options;
  const provider = providers[source];
  if (!provider.enabled) return { status: "failed" };
  const ask = async (area: SearchArea): Promise<{ status: "ok"; places: Place[] } | Failure> => {
    try {
      const response = await fetcher(searchUrl(source, provider.url, query, area), {
        credentials: "omit",
        referrerPolicy: "origin",
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.status === 429) return { status: "busy" };
      if (!response.ok) return { status: "failed" };
      return { status: "ok", places: parsePlaces(source, await response.json()) };
    } catch (error) {
      console.warn("Recherche de lieux impossible", error);
      return { status: "failed" };
    }
  };
  const answers = await Promise.all(SEARCH_AREAS.map(ask));
  const places = mergePlaces(query, answers.map((answer) => (answer.status === "ok" ? answer.places : [])));
  const down = answers.findIndex((answer) => answer.status !== "ok");
  if (down === -1) return { status: "ok", places };
  // Sans aucun lieu, une panne même partielle n'est pas « rien trouvé ».
  if (places.length === 0) return { status: answers.some((answer) => answer.status === "busy") ? "busy" : "failed" };
  return { status: "ok", places, missing: SEARCH_AREAS[down] };
}
