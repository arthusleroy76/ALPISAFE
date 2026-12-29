/**
 * Relais de MeteoAlarm, côté serveur : le flux de la France est relu au plus toutes les deux minutes (les conditions
 * imposent moins de cinq en moyenne), sans aucune position ; seuls les numéros de département viennent du navigateur.
 */
import departments from "@/features/vigilances/donnees/departements.json";
import { areaKey, parseCap, parseFeed, type Cap, type Feed, type Warning } from "@/features/vigilances/logique/vigilance";
import { providers } from "@/shared/providers";

const KEEP_MS = 2 * 60_000;
const TIMEOUT_MS = 10_000;
const FEED_MAX_CHARS = 2_000_000;
const CAP_MAX_CHARS = 200_000;
/** Au-delà, rien n'est rendu : une liste coupée se lirait comme complète. */
const MAX_WARNINGS = 40;
const KEPT_CAPS = 300;
/** Noms que le flux peut porter. L'Andorre y figure parfois : elle n'est pas un département demandé. */
const KNOWN_AREAS = new Set([...departments.departments.map(({ name }) => areaKey(name)), "andorre"]);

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

  /** Un avis n'est gardé qu'une fois lu : une page d'erreur rendue avec un code 200 sera redemandée. */
  const cap = async (address: string): Promise<Cap> => {
    const known = caps.get(address);
    const body = known ?? (await get(address, CAP_MAX_CHARS));
    const read = parseCap(body, now());
    if (!read) throw new Error(`Avis MeteoAlarm illisible : ${address}`);
    if (!known) {
      if (caps.size >= KEPT_CAPS) caps.delete(caps.keys().next().value!);
      caps.set(address, body);
    }
    return read;
  };

  /** Les adresses des avis à lire pour ces départements, ou `null` au moindre doute sur une entrée. */
  const addressesFor = ({ entries }: Feed, wanted: Set<string>) => {
    if (entries.some((entry) => !KNOWN_AREAS.has(areaKey(entry.area)))) return null;
    const ours = entries.filter((entry) => wanted.has(areaKey(entry.area)));
    if (ours.some((entry) => !entry.readable)) return null;
    // Une mise à jour ou une annulation déjà expirée compte encore si elle suit un avis en cours.
    const oldest = Math.min(...ours.filter((entry) => entry.live).map((entry) => entry.sent));
    const needed = ours.filter((entry) => entry.live || (entry.supersedes && entry.sent > oldest));
    // Un avis couvre souvent plusieurs départements : le flux le répète, l'avis n'est lu qu'une fois.
    const addresses = [...new Set(needed.map((entry) => entry.url))];
    const expected = addresses.every((address) => address.startsWith(`${url}/api/v1/warnings/feeds-france/`));
    return expected && addresses.length <= MAX_WARNINGS ? addresses : null;
  };

  return async function readWarnings(codes: string[]): Promise<RelayAnswer> {
    if (url === "off") return { status: "failed" };
    const wanted = new Set(departments.departments.filter(({ code }) => codes.includes(code)).map(({ name }) => areaKey(name)));
    const current = feed();
    const read = await current.feed;
    if (!read) return { status: "failed" };
    const addresses = addressesFor(read, wanted);
    if (!addresses) return { status: "failed" };
    try {
      const found = await Promise.all(addresses.map(cap));
      if (found.some(({ warnings }) => warnings.some(({ areas }) => areas.some((area) => !KNOWN_AREAS.has(areaKey(area)))))) return { status: "failed" };
      const replaced = new Set(found.flatMap(({ replaces }) => replaces));
      const warnings = found
        .filter(({ id }) => !replaced.has(id))
        .flatMap((advice) => advice.warnings)
        .map((warning) => ({ ...warning, areas: warning.areas.filter((area) => wanted.has(areaKey(area))) }))
        .filter((warning) => warning.areas.length > 0);
      return { status: "ok", warnings, updatedAt: read.updatedAt, readAt: current.readAt };
    } catch (error) {
      console.warn("Avis MeteoAlarm illisible", error);
      return { status: "failed" };
    }
  };
}

export const readWarnings = createWarningsRelay({ url: providers.meteoalarm.enabled ? providers.meteoalarm.url : "off" });
