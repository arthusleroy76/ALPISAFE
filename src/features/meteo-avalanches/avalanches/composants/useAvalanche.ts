import { useState } from "react";
import { fetchBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche";
import type { BulletinAnswer } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";

export type ShownBulletins = Extract<BulletinAnswer, { status: "ok" }>;

/** Rien n'est demandé sans un geste. La réponse couvre toute la zone de la source : changer de point ne redemande rien. */
export function useAvalanche(fetchFromRelay: () => Promise<BulletinAnswer> = fetchBulletin) {
  const [step, setStep] = useState<"idle" | "asking" | "failed">("idle");
  const [shown, setShown] = useState<ShownBulletins | null>(null);

  const ask = async () => {
    setStep("asking");
    const answer = await fetchFromRelay();
    setShown(answer.status === "ok" ? answer : null);
    setStep(answer.status === "ok" ? "idle" : "failed");
    return answer.status === "ok" ? answer : null;
  };

  return { step, shown, ask };
}

export type Avalanche = ReturnType<typeof useAvalanche>;
