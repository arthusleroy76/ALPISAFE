/** Les trois sources, chacune seule : la panne de l'une n'efface pas les autres. */
import { parseBolzano, bolzanoUrl } from "@/features/routes-et-cols/logique/bolzano";
import { closuresUrl, parseClosures, type Closures } from "@/features/routes-et-cols/logique/ign";
import { sectorsFor, type LatLng, type RoadEvent } from "@/features/routes-et-cols/logique/events";
import type { BisonAnswer } from "@/features/routes-et-cols/donnees/bison-server";
import { providers as configured } from "@/shared/providers";
import { object } from "@/shared/validation/read";

type Failed = { status: "failed" };
/** `null` : source non demandée (hors secteur ou coupée). */
export type Roads = {
  bison: BisonAnswer | null;
  ign: ({ status: "ok" } & Closures) | Failed | null;
  bolzano: { status: "ok"; events: RoadEvent[] } | Failed | null;
};

type Source = { enabled: boolean; url: string };
type Options = {
  providers?: { bison: Source; ign: Source; bolzano: Source };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
};

const TIMEOUT_MS = 30_000;
const failed: Failed = { status: "failed" };

export function createRoads({ providers = { bison: configured.bisonFute, ign: configured.ignRoads, bolzano: configured.bolzanoRoads }, fetcher = fetch, now = Date.now }: Options = {}) {
  /** `null` : pas de réponse lisible. */
  const json = async (url: string): Promise<unknown> => {
    try {
      const response = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      return response.ok ? await response.json() : null;
    } catch (error) {
      console.warn("Source routière injoignable", error);
      return null;
    }
  };

  const bison = async (): Promise<BisonAnswer> => {
    const body = object(await json("/api/routes/bison"));
    return body.status === "ok" && Array.isArray(body.events) && typeof body.publishedAt === "number" ? (body as BisonAnswer) : failed;
  };
  const ign = async (from: LatLng): Promise<NonNullable<Roads["ign"]>> => {
    const closures = parseClosures(await json(closuresUrl(providers.ign.url, from)), from);
    return closures ? { status: "ok", ...closures } : failed;
  };
  const bolzano = async (): Promise<NonNullable<Roads["bolzano"]>> => {
    const events = parseBolzano(await json(bolzanoUrl(providers.bolzano.url, now())), now());
    return events ? { status: "ok", events } : failed;
  };

  const find = async (from: LatLng): Promise<Roads> => {
    const sectors = sectorsFor(from);
    const [fromBison, fromIgn, fromBolzano] = await Promise.all([
      sectors.france && providers.bison.enabled ? bison() : null,
      sectors.france && providers.ign.enabled ? ign(from) : null,
      sectors.bolzano && providers.bolzano.enabled ? bolzano() : null,
    ]);
    return { bison: fromBison, ign: fromIgn, bolzano: fromBolzano };
  };
  return { find };
}
