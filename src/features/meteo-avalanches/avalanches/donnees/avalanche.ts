import type { AinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import type { BulletinAnswer } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";

async function askRelay(path: string): Promise<BulletinAnswer> {
  try {
    const response = await fetch(path, { credentials: "same-origin", signal: AbortSignal.timeout(20_000) });
    const body = (await response.json()) as BulletinAnswer;
    return response.ok && body.status === "ok" ? body : { status: "failed" };
  } catch (error) {
    console.warn("Bulletin d'avalanche impossible à demander", error);
    return { status: "failed" };
  }
}

/** Demande au relais d'AlpiSafe : le point choisi reste sur l'appareil. */
export const fetchBulletin = () => askRelay("/api/avalanche/ch");
/** Bulletin de l'Euregio et de Carinthie : même relais, même garde côté serveur. */
export const fetchEuregioBulletin = () => askRelay("/api/avalanche/euregio");
/** Seul le numéro de la région part : le point reste sur l'appareil. */
export const fetchAinevaBulletin = (region: AinevaRegion) => askRelay(`/api/avalanche/it?region=${region}`);
export const fetchAranBulletin = () => askRelay("/api/avalanche/aran");
