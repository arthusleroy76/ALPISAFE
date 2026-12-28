/**
 * Relais de Vigicrues, côté serveur : le fichier national (environ 1 Mo) est lu au plus toutes les quinze minutes, sans
 * aucune coordonnée, et seuls les tronçons proches du point repartent vers le navigateur.
 */
import { isNear } from "@/features/debits-et-glace/logique/countries";
import { HYDRO_RADIUS_KM } from "@/features/debits-et-glace/logique/hydro";
import { parseVigicrues, sectionsNear, type Bulletin, type VigilanceAnswer } from "@/features/debits-et-glace/logique/vigilance";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { providers } from "@/shared/providers";

const KEEP_MS = 15 * 60_000;
const RETRY_MS = 60_000;
const FETCH_TIMEOUT_MS = 15_000;

type Options = { url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };

export function createVigilanceRelay({ url, fetcher = fetch, now = Date.now }: Options) {
  let kept: { bulletin: Promise<Bulletin | null>; until: number } | null = null;

  const ask = async () => {
    const response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    return response.ok ? parseVigicrues(await response.json()) : null;
  };
  const load = () => {
    if (!kept || now() >= kept.until) {
      const fresh = { bulletin: ask().catch((error) => { console.warn("Vigicrues injoignable", error); return null; }), until: now() + KEEP_MS };
      void fresh.bulletin.then((bulletin) => { if (!bulletin) fresh.until = now() + RETRY_MS; });
      kept = fresh;
    }
    return kept.bulletin;
  };

  const read = async (point: Point): Promise<VigilanceAnswer> => {
    if (url === "off") return { status: "failed" };
    if (!isNear("fr", point)) return { status: "out" };
    const bulletin = await load();
    if (!bulletin) return { status: "failed" };
    const sections = sectionsNear(point, bulletin.sections);
    const common = { publishedAt: bulletin.publishedAt, radiusKm: HYDRO_RADIUS_KM, receivedAt: now() };
    return sections.length ? { status: "ok", sections, ...common } : { status: "none", ...common };
  };

  return { read };
}

export const readVigilance = createVigilanceRelay({ url: providers.vigicrues.enabled ? providers.vigicrues.url : "off" });
