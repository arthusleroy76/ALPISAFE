import type { OsmHut } from "@/features/refuges/logique/opening";
import type { TerrainPoint } from "@/features/refuges/logique/points";
import type { HutComment } from "@/features/refuges/logique/comments";
import { hutsNear, hutUrl, listUrl, parseHut, parseHuts, type HutArea, type HutDetails, type NearHut } from "@/features/refuges/logique/refuges";
import { providers as configured, type Providers } from "@/shared/providers";

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object";

export type HutList = { status: "ok"; huts: NearHut[]; truncated: boolean; askedAt: number } | { status: "failed" };
export type HutSheet = { status: "ok"; hut: HutDetails; askedAt: number } | { status: "failed" };
export type HutComments = { status: "ok"; comments: HutComment[]; truncated: boolean; askedAt: number } | { status: "failed" };

export type RecentComments =
  | {
      status: "ok"; comments: Array<HutComment & { point: string; link: string | null }>;
      /** Points à moins du rayon, et combien ont été lus. `cut` : la liste des points a été coupée par le service. */
      pointsNear: number; pointsRead: number; cut: boolean;
    }
  | { status: "failed" };
export type TerrainList = { status: "ok"; points: Array<TerrainPoint & { distanceM: number }>; truncated: boolean } | { status: "failed" };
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
  const read = async <T>(url: string, parse: (json: unknown) => T | null, from: { service: { enabled: boolean }; label: string; limitMs: number; relay?: boolean } = { service: provider, label: "refuges.info", limitMs: timeoutMs }): Promise<{ value: T; askedAt: number } | null> => {
    if (!from.service.enabled) return null;
    const kept = known.get(url);
    if (kept) return kept as { value: T; askedAt: number };
    try {
      // Le relais est sur notre site, qui reçoit ses cookies ; refuges.info n'en reçoit aucun. Un relais qui répond « occupé » ou « échec » a un code non 2xx : le corps est lu dans les deux cas.
      const response = await fetcher(url, from.relay ? { credentials: "same-origin", signal: AbortSignal.timeout(from.limitMs) } : { credentials: "omit", referrerPolicy: "origin", signal: AbortSignal.timeout(from.limitMs) });
      const value = response.ok || from.relay ? parse(await response.json().catch(() => null)) : null;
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
    /** Les coordonnées du refuge partent chez Overpass, par le relais du serveur d'AlpiSafe. Délai large : deux essais de 25 s au plus. */
    async opening(hut: { name: string; kind: string; lat: number; lng: number }): Promise<HutOpening> {
      try {
        // Chargé à la première fiche ouverte : la carte n'en porte pas le poids avant.
        const { matchOsmHut, parseOsmHuts } = await import("@/features/refuges/logique/opening");
        const url = `/api/osm?${new URLSearchParams({ kind: "refuge-opening", lat: String(hut.lat), lng: String(hut.lng) })}`;
        const answer = await read(url, (json) => (isObject(json) && json.status === "ok" ? parseOsmHuts(json.data) : null), { service: overpass, label: "le relais OpenStreetMap", limitMs: 60_000, relay: true });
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
    /** Points d'eau et passages délicats : une demande à part, pour que sa panne ne cache pas les hébergements. */
    async points(area: HutArea): Promise<TerrainList> {
      try {
        const { parseTerrainPoints, terrainPointsUrl } = await import("@/features/refuges/logique/points");
        const answer = await read(terrainPointsUrl(provider.url, area.bbox), parseTerrainPoints);
        return answer ? { status: "ok", points: hutsNear(answer.value.points, area), truncated: answer.value.truncated } : { status: "failed" };
      } catch (error) {
        console.warn("Lecture des points d'eau impossible à charger", error);
        return { status: "failed" };
      }
    },
    async details(id: number): Promise<HutSheet> {
      const answer = await read(hutUrl(provider.url, id), parseHut);
      return answer ? { status: "ok", hut: answer.value, askedAt: answer.askedAt } : { status: "failed" };
    },
    /** Demande distincte de la fiche : son échec ne doit pas cacher la fiche. */
    async comments(id: number): Promise<HutComments> {
      try {
        const { commentsUrl, parseComments, HUT_COMMENTS_MAX } = await import("@/features/refuges/logique/comments");
        const answer = await read(commentsUrl(provider.url, [id]), parseComments);
        return answer ? { status: "ok", comments: answer.value.slice(0, HUT_COMMENTS_MAX), truncated: answer.value.length > HUT_COMMENTS_MAX, askedAt: answer.askedAt } : { status: "failed" };
      } catch (error) {
        console.warn("Lecture des commentaires impossible à charger", error);
        return { status: "failed" };
      }
    },
    /** Deux demandes au plus : les points du rectangle (jamais la trace), puis les commentaires des plus proches. */
    async recentComments(area: HutArea): Promise<RecentComments> {
      try {
        const { commentsUrl, parseComments, recentPointsUrl, RECENT_POINTS_MAX } = await import("@/features/refuges/logique/comments");
        const list = await read(recentPointsUrl(provider.url, area.bbox), parseHuts);
        if (!list) return { status: "failed" };
        const near = hutsNear(list.value.huts, area);
        const asked = near.slice(0, RECENT_POINTS_MAX);
        const answer = asked.length ? await read(commentsUrl(provider.url, asked.map((point) => point.id)), parseComments) : { value: [] };
        if (!answer) return { status: "failed" };
        const comments = answer.value.flatMap((comment) => {
          const point = asked.find(({ id }) => id === comment.pointId);
          return point ? [{ ...comment, point: point.name, link: point.link && `${point.link}#C${comment.id}` }] : [];
        });
        return { status: "ok", comments, pointsNear: near.length, pointsRead: asked.length, cut: list.value.truncated };
      } catch (error) {
        console.warn("Lecture des commentaires impossible à charger", error);
        return { status: "failed" };
      }
    },
  };
}
