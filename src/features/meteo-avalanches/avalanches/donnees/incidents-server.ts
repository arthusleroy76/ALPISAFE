/**
 * Relais des avalanches signalées (avalanche.report), côté serveur : la réponse brute porte des données sur les
 * personnes, qui ne sont ni lues, ni gardées, ni renvoyées. Seule la région part, jamais le point.
 */
import { incidentsSince, parseIncidents, seasonYear, type Incident, type IncidentRegion } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import { providers } from "@/shared/providers";
import { siteConfig } from "@/shared/seo/site";

export type IncidentAnswer = { status: "ok"; incidents: Incident[]; dropped: number; receivedAt: number } | { status: "failed" };

const KEEP_MS = 30 * 60_000;
const RETRY_MS = 60_000;

type Options = { url: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };

export function createIncidentSource({ url, fetcher = fetch, now = Date.now }: Options) {
  const kept = new Map<IncidentRegion, { answer: Promise<IncidentAnswer>; until: number }>();
  const ask = async (region: IncidentRegion): Promise<IncidentAnswer> => {
    try {
      const at = now();
      const response = await fetcher(`${url}?region=${region}&seasonYear=${seasonYear(at)}`, {
        cache: "no-store", signal: AbortSignal.timeout(15_000), headers: { "user-agent": `AlpiSafe (+${siteConfig.url})` },
      });
      const batch = response.ok ? parseIncidents(await response.json(), region, incidentsSince(at)) : null;
      if (batch) return { status: "ok", incidents: batch.incidents, dropped: batch.dropped, receivedAt: now() };
      console.warn(`Avalanches signalées (${region}) illisibles`, response.status);
    } catch (error) {
      console.warn(`Avalanches signalées (${region}) injoignables`, error);
    }
    return { status: "failed" };
  };
  return (region: IncidentRegion): Promise<IncidentAnswer> => {
    if (url === "off") return Promise.resolve({ status: "failed" });
    const current = kept.get(region);
    if (current && now() < current.until) return current.answer;
    const entry = { answer: ask(region), until: now() + KEEP_MS };
    void entry.answer.then((answer) => { if (answer.status === "failed") entry.until = now() + RETRY_MS; });
    kept.set(region, entry);
    return entry.answer;
  };
}

export const readIncidents = createIncidentSource({ url: providers.incidents.enabled ? providers.incidents.url : "off" });
