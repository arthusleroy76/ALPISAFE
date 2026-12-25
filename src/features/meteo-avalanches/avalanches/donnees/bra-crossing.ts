import type { BulletinSource } from "@/features/meteo-avalanches/avalanches/logique/crossing";
import { braState } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { braSource } from "@/features/meteo-avalanches/avalanches/logique/bra-bulletin";
import { fetchBra } from "./bra";
import type { BraAnswer } from "./bra-server";

export type FrenchSource = { status: "ok"; source: BulletinSource } | { status: "none" | "failed" | "expired" };

/**
 * Le bulletin du massif choisi, prêt à croiser. Sans clé Météo-France côté serveur, le relais répond « échec » :
 * l'état est rendu tel quel, rien n'est complété.
 */
export async function loadFrenchSource(massif: number, ask: (massif: number) => Promise<BraAnswer> = fetchBra, now = Date.now()): Promise<FrenchSource> {
  let answer: BraAnswer;
  try {
    answer = await ask(massif);
  } catch {
    return { status: "failed" };
  }
  if (answer.status !== "ok") return { status: answer.status };
  return braState(answer.bulletin, now) === "valable" ? { status: "ok", source: braSource(answer.bulletin) } : { status: "expired" };
}
