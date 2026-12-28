/**
 * Relais des bulletins d'avalanche EAWS, côté serveur : leurs interfaces ne sont pas dimensionnées pour
 * servir chaque visiteur d'un site, AlpiSafe les sollicite donc au plus une fois toutes les dix minutes
 * par serveur. `parse` : lecture propre à chaque source (SLF, Euregio…).
 */
import { AINEVA_REGION_IDS, type AinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import { parseCaaml, parseContours } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import eawsRegions from "@/features/meteo-avalanches/avalanches/donnees/eaws-regions.json";
import eawsItalyAran from "@/features/meteo-avalanches/avalanches/donnees/eaws-regions-italie-aran.json";
import { parseBulletins, type Bulletin } from "@/features/meteo-avalanches/avalanches/logique/slf";
import { providers } from "@/shared/providers";
import { siteConfig } from "@/shared/seo/site";

export type BulletinAnswer = { status: "ok"; bulletins: Bulletin[]; receivedAt: number } | { status: "failed" };

const KEEP_MS = 10 * 60_000;
const RETRY_MS = 60_000;

type Options = {
  url: string;
  label?: string;
  parse?: (body: unknown) => Bulletin[] | null;
  userAgent?: string;
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
};

export function createBulletinSource({ url, label = "du SLF", parse = parseBulletins, userAgent, fetcher = fetch, now = Date.now }: Options) {
  let kept: { answer: Promise<BulletinAnswer>; until: number } | null = null;
  const ask = async (): Promise<BulletinAnswer> => {
    try {
      const response = await fetcher(url, {
        cache: "no-store", signal: AbortSignal.timeout(15_000), headers: userAgent ? { "user-agent": userAgent } : undefined,
      });
      const bulletins = response.ok ? parse(await response.json()) : null;
      if (bulletins) return { status: "ok", bulletins, receivedAt: now() };
      console.warn(`Bulletin ${label} illisible`, response.status);
    } catch (error) {
      console.warn(`Bulletin ${label} injoignable`, error);
    }
    return { status: "failed" };
  };
  return (): Promise<BulletinAnswer> => {
    if (url === "off") return Promise.resolve({ status: "failed" });
    if (kept && now() < kept.until) return kept.answer;
    const entry = { answer: ask(), until: now() + KEEP_MS };
    // Un échec n'est retenu qu'une minute, et ne fait pas resservir une réponse plus ancienne.
    void entry.answer.then((answer) => { if (answer.status === "failed") entry.until = now() + RETRY_MS; });
    kept = entry;
    return entry.answer;
  };
}

export const readSwissBulletin = createBulletinSource({ url: providers.avalanche.enabled ? providers.avalanche.url : "off" });

const eawsContours = { ...parseContours(eawsRegions), ...parseContours(eawsItalyAran) };

/** Relais d'un fichier CAAML v6 : mêmes règles d'usage pour avalanche.report, AINEVA et Lauegi. */
const caamlSource = (url: string, label: string) =>
  createBulletinSource({ url, label, parse: (body) => parseCaaml(body, eawsContours), userAgent: `AlpiSafe (+${siteConfig.url})` });

export const readEuregioBulletin = caamlSource(providers.euregio.enabled ? providers.euregio.url : "off", "de l’Euregio");
export const readAranBulletin = caamlSource(providers.aran.enabled ? providers.aran.url : "off", "du Val d’Aran");
/** Une garde par région. */
export const readAinevaBulletin = Object.fromEntries(AINEVA_REGION_IDS.map((region) => [
  region,
  caamlSource(providers.aineva.enabled ? `${providers.aineva.url}/${region}_fr_CAAMLv6.json` : "off", `d’AINEVA (${region})`),
])) as Record<AinevaRegion, () => Promise<BulletinAnswer>>;
