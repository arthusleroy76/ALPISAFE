import type { SkitourTopoAnswer, SkitourToposAnswer } from "@/features/itineraires/logique/skitour";

/** Demande au relais d'AlpiSafe, qui détient la clé. Rien n'est gardé dans le navigateur. */
async function ask<T extends SkitourTopoAnswer | SkitourToposAnswer>(query: Record<string, string>): Promise<T | { status: "busy" } | { status: "failed" }> {
  try {
    const response = await fetch(`/api/itineraires/skitour?${new URLSearchParams(query)}`, { signal: AbortSignal.timeout(25_000) });
    if (response.status === 429) return { status: "busy" };
    const answer = (await response.json()) as T;
    return response.ok && answer.status === "ok" ? answer : { status: "failed" };
  } catch (error) {
    console.warn("Skitour indisponible", error);
    return { status: "failed" };
  }
}

export const fetchSkitourTopos = ({ lat, lng }: { lat: number; lng: number }): Promise<SkitourToposAnswer> => ask<SkitourToposAnswer>({ lat: String(lat), lng: String(lng) });
export const fetchSkitourTopo = (id: number): Promise<SkitourTopoAnswer> => ask<SkitourTopoAnswer>({ topo: String(id) });
