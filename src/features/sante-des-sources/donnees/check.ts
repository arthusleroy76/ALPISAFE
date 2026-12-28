/**
 * Vérification des relais, à la demande : en parallèle, chacun borné dans le temps, et la réponse entière gardée une
 * minute. Elle ne rend que des états et des heures : rien de ce qu'un service a écrit n'en sort.
 */
import type { CheckedSource, HealthReport, RelayedId } from "@/features/sante-des-sources/logique/sources";

export type Reading = { status: string; receivedAt?: number };
/** Sans `read`, la source est allumée mais n'est pas interrogée (quota). */
export type Probe = { id: RelayedId; enabled: boolean; read?: () => Promise<Reading> };

const TIMEOUT_MS = 8_000;
const KEEP_MS = 60_000;

type Options = { probes: Probe[]; now?: () => number };

export function createHealthCheck({ probes, now = Date.now }: Options) {
  let kept: { report: Promise<HealthReport>; until: number } | null = null;

  const check = async ({ id, enabled, read }: Probe): Promise<CheckedSource> => {
    if (!enabled) return { id, state: "off" };
    if (!read) return { id, state: "untested" };
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const tooLate = new Promise<Reading>((resolve) => { timer = setTimeout(resolve, TIMEOUT_MS, { status: "failed" }); });
      const { status, receivedAt } = await Promise.race([read(), tooLate]);
      // « none » : le service a répondu qu'il n'a pas de bulletin (hors saison).
      if (status !== "ok" && status !== "none") return { id, state: "failed" };
      return { id, state: "ok", ...(receivedAt === undefined ? {} : { receivedAt }) };
    } catch (error) {
      console.warn("Vérification d’une source impossible", id, error);
      return { id, state: "failed" };
    } finally {
      clearTimeout(timer);
    }
  };

  return (): Promise<HealthReport> => {
    const time = now();
    if (!kept || time >= kept.until) {
      kept = { report: Promise.all(probes.map(check)).then((sources) => ({ checkedAt: time, sources })), until: time + KEEP_MS };
    }
    return kept.report;
  };
}
