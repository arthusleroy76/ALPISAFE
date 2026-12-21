import type { OsmHut } from "@/domain/refuges/opening";
import { hutCommentsUrl, hutsNear, hutUrl, listUrl, parseHut, parseHutComments, parseHuts, type HutArea, type HutComment, type HutDetails, type NearHut } from "@/domain/refuges/refuges";
import { providers as configured, type Providers } from "@/providers";

export type HutList = { status: "ok"; huts: NearHut[]; truncated: boolean; askedAt: number } | { status: "failed" };
export type HutSheet = { status: "ok"; hut: HutDetails; askedAt: number } | { status: "failed" };
export type HutComments = { status: "ok"; comments: HutComment[]; truncated: boolean; askedAt: number } | { status: "failed" };

export type HutOpening = { status: "ok"; match: OsmHut | null } | { status: "failed" };

type Options = {
  provider?: Providers["refuges"];
  overpass?: Providers["routes"]["osm"];
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
  now?: () => number;
};

/** Services gratuits : une demande par zone ou par fiche, gardée le temps de la page. Les échecs ne le sont pas. */
export function createRefuges({ provider = configured.refuges, overpass = configured.routes.osm, fetcher = fetch, timeoutMs = 10_000, now = Date.now }: Options = {}) {
  const known = new Map<string, { value: unknown; askedAt: number }>();
  const read = async <T>(url: string, parse: (json: unknown) => T | null, from = { service: provider, label: "refuges.info", limitMs: timeoutMs }): Promise<{ value: T; askedAt: number } | null> => {
    if (!from.service.enabled) return null;
    const kept = known.get(url);
    if (kept) return kept as { value: T; askedAt: number };
    try {
      const response = await fetcher(url, { credentials: "omit", referrerPolicy: "origin", signal: AbortSignal.timeout(from.limitMs) });
      const value = response.ok ? parse(await response.json()) : null;
      if (value === null) {
        console.warn(`Réponse de ${from.label} illisible`, response.status);
        return null;
      }
      const entry = { value, askedAt: now() };
      known.set(url, entry);
      return entry;
    } catch (error) {
      console.warn(`${from.label} injoignable`, error);
      return null;
    }
  };
  return {
    /** Faux quand Overpass est coupé : la fiche ne parle alors pas de période. */
    opens: overpass.enabled,
    /** Les coordonnées du refuge partent chez Overpass. Délai large : la requête s'en accorde 25 s. */
    async opening(hut: { name: string; kind: string; lat: number; lng: number }): Promise<HutOpening> {
      try {
        // Chargé à la première fiche ouverte : la carte n'en porte pas le poids avant.
        const { matchOsmHut, openingQuery, parseOsmHuts } = await import("@/domain/refuges/opening");
        const url = `${overpass.url}?${new URLSearchParams({ data: openingQuery(hut) })}`;
        const answer = await read(url, parseOsmHuts, { service: overpass, label: "Overpass", limitMs: 30_000 });
        return answer ? { status: "ok", match: matchOsmHut(hut, answer.value) } : { status: "failed" };
      } catch (error) {
        console.warn("Lecture de la période d'ouverture impossible à charger", error);
        return { status: "failed" };
      }
    },
    async list(area: HutArea): Promise<HutList> {
      const answer = await read(listUrl(provider.url, area.bbox), parseHuts);
      return answer ? { status: "ok", huts: hutsNear(answer.value.huts, area), truncated: answer.value.truncated, askedAt: answer.askedAt } : { status: "failed" };
    },
    async details(id: number): Promise<HutSheet> {
      const answer = await read(hutUrl(provider.url, id), parseHut);
      return answer ? { status: "ok", hut: answer.value, askedAt: answer.askedAt } : { status: "failed" };
    },
    /** Demande distincte de la fiche : son échec ne doit pas cacher la fiche. */
    async comments(id: number): Promise<HutComments> {
      const answer = await read(hutCommentsUrl(provider.url, id), parseHutComments);
      return answer ? { status: "ok", comments: answer.value.comments, truncated: answer.value.truncated, askedAt: answer.askedAt } : { status: "failed" };
    },
  };
}
