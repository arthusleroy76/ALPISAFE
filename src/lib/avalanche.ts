import type { BulletinAnswer } from "@/lib/avalanche-server";

/** Demande au relais d'AlpiSafe : le point choisi reste sur l'appareil. */
export async function fetchBulletin(): Promise<BulletinAnswer> {
  try {
    const response = await fetch("/api/avalanche/ch", { credentials: "same-origin", signal: AbortSignal.timeout(20_000) });
    const body = (await response.json()) as BulletinAnswer;
    return response.ok && body.status === "ok" ? body : { status: "failed" };
  } catch (error) {
    console.warn("Bulletin d'avalanche impossible à demander", error);
    return { status: "failed" };
  }
}
