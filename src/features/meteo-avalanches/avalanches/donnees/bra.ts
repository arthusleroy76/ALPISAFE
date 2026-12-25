import type { BraAnswer } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";

/** Demande au relais d'AlpiSafe : seul le numéro du massif part. */
export async function fetchBra(massif: number): Promise<BraAnswer> {
  try {
    const response = await fetch(`/api/avalanche/fr?massif=${massif}`, { credentials: "same-origin", signal: AbortSignal.timeout(20_000) });
    const body = (await response.json()) as BraAnswer;
    return response.ok && (body.status === "ok" || body.status === "none") ? body : { status: "failed" };
  } catch (error) {
    console.warn("Bulletin de Météo-France impossible à demander", error);
    return { status: "failed" };
  }
}
