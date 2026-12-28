/**
 * Relais de MeteoAlarm, côté serveur : le flux de la France est relu au plus toutes les deux minutes (les conditions
 * imposent moins de cinq en moyenne), sans aucune position ; seuls les numéros de département viennent du navigateur.
 */
import departments from "@/features/vigilances/donnees/departements.json";
import { areaKey, parseCap, parseFeed, type Feed, type Warning } from "@/features/vigilances/logique/vigilance";
import { providers } from "@/shared/providers";

const KEEP_MS = 2 * 60_000;
const TIMEOUT_MS = 10_000;
const FEED_MAX_CHARS = 2_000_000;
const CAP_MAX_CHARS = 200_000;
/** Au-delà, rien n'est rendu : une liste coupée se lirait comme complète. */
const MAX_WARNINGS = 40;
const KEPT_CAPS = 300;

export type RelayAnswer = { status: "ok"; warnings: Warning[]; updatedAt: number; readAt: number } | { status: "failed" };

type Options = { url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };

export function createWarningsRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  let kept: { feed: Promise<Feed | null>; readAt: number } | null = null;
  /** Un avis publié ne change pas : son adresse suffit à le garder. */
  const caps = new Map<string, string>();

  const get = async (address: string, limit: number) => {
    const response = await fetcher(address, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`MeteoAlarm a répondu ${response.status}`);
    const body = await response.text();
    if (body.length > limit) throw new Error("Réponse de MeteoAlarm trop grosse");
    return body;
  };

  const feed = () => {
    if (!kept || now() - kept.readAt >= KEEP_MS) {
      const readAt = now();
      const asked = get(`${url}/feeds/meteoalarm-legacy-atom-france`, FEED_MAX_CHARS)
        .then((body) => parseFeed(body, readAt))
        .catch((error) => { console.warn("MeteoAlarm injoignable", error); return null; });
      const fresh = { feed: asked, readAt };
      // Une panne n'est pas gardée : la demande suivante réessaie.
      void asked.then((read) => { if (!read && kept === fresh) kept = null; });
      kept = fresh;
    }
    return kept;
  };

  const cap = async (address: string) => {
    const known = caps.get(address);
    if (known) return known;
    const body = await get(address, CAP_MAX_CHARS);
    if (caps.size >= KEPT_CAPS) caps.delete(caps.keys().next().value!);
    caps.set(address, body);
    return body;
  };

  return async function readWarnings(codes: string[]): Promise<RelayAnswer> {
    if (url === "off") return { status: "failed" };
    const wanted = new Set(departments.departments.filter(({ code }) => codes.includes(code)).map(({ name }) => areaKey(name)));
    const current = feed();
    const read = await current.feed;
    if (!read) return { status: "failed" };
    // Un avis couvre souvent plusieurs départements : le flux le répète, l'avis n'est lu qu'une fois.
    const addresses = [...new Set(read.entries.filter((entry) => wanted.has(areaKey(entry.area))).map((entry) => entry.url))]
      .filter((address) => address.startsWith(`${url}/api/v1/warnings/feeds-france/`));
    if (addresses.length > MAX_WARNINGS) return { status: "failed" };
    try {
      const found = await Promise.all(addresses.map(async (address) => parseCap(await cap(address), now())));
      if (found.includes(undefined)) return { status: "failed" };
      const warnings = found.flatMap((warning) => (warning ? [{ ...warning, areas: warning.areas.filter((area) => wanted.has(areaKey(area))) }] : []));
      return { status: "ok", warnings, updatedAt: read.updatedAt, readAt: current.readAt };
    } catch (error) {
      console.warn("Avis MeteoAlarm illisible", error);
      return { status: "failed" };
    }
  };
}

export const readWarnings = createWarningsRelay({ url: providers.meteoalarm.enabled ? providers.meteoalarm.url : "off" });
