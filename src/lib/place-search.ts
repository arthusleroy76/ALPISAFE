import { parsePlaces, searchUrl, type Place, type SearchSource } from "@/domain/search/places";
import { providers as configured, type Providers } from "@/providers";

export type SearchAnswer = { status: "ok"; places: Place[] } | { status: "busy" } | { status: "failed" };

type Options = {
  providers?: Providers["search"];
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

/** Un seul envoi, vers le seul fournisseur choisi, sans témoin ni adresse de page détaillée. */
export async function searchPlaces(source: SearchSource, query: string, options: Options = {}): Promise<SearchAnswer> {
  const { providers = configured.search, fetcher = fetch, timeoutMs = 10_000 } = options;
  const provider = providers[source];
  if (!provider.enabled) return { status: "failed" };
  try {
    const response = await fetcher(searchUrl(source, provider.url, query), {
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
}
