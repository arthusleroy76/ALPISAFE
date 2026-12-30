import type { IncidentAnswer } from "@/features/meteo-avalanches/avalanches/donnees/incidents-server";
import type { Incident, IncidentRegion } from "@/features/meteo-avalanches/avalanches/logique/incidents";

export type IncidentReading = { incidents: Incident[]; dropped: number; receivedAt: number | null; failed: IncidentRegion[] };

async function askRelay(region: IncidentRegion): Promise<IncidentAnswer> {
  try {
    const response = await fetch(`/api/avalanche/observations?region=${region}`, { credentials: "same-origin", signal: AbortSignal.timeout(20_000) });
    const body = (await response.json()) as IncidentAnswer;
    return response.ok && body.status === "ok" ? body : { status: "failed" };
  } catch (error) {
    console.warn("Avalanches signalées impossibles à demander", error);
    return { status: "failed" };
  }
}

/** Seuls les numéros de région partent vers le relais : le point reste sur l'appareil. */
export async function fetchIncidents(regions: IncidentRegion[]): Promise<IncidentReading> {
  const answers = await Promise.all(regions.map(askRelay));
  const read = answers.flatMap((answer) => (answer.status === "ok" ? [answer] : []));
  return {
    incidents: read.flatMap((answer) => answer.incidents),
    // Ancien cache sans ce champ : compté pour rien, plutôt que de faire tomber la lecture.
    dropped: read.reduce((sum, answer) => sum + (answer.dropped ?? 0), 0),
    receivedAt: read.length ? Math.min(...read.map((answer) => answer.receivedAt)) : null,
    failed: regions.filter((_, index) => answers[index].status === "failed"),
  };
}
