import { useState } from "react";
import { fetchBra } from "@/lib/bra";
import type { BraAnswer } from "@/lib/bra-server";

/** Rien n'est demandé sans un geste. Une réponse ne vaut que pour le massif demandé. */
export function useFrenchAvalanche(first: number | null = null, fetchFromRelay: typeof fetchBra = fetchBra) {
  const [massif, setMassif] = useState<number | null>(first);
  const [step, setStep] = useState<"idle" | "asking">("idle");
  const [shown, setShown] = useState<{ massif: number; answer: BraAnswer } | null>(null);

  const ask = async () => {
    if (massif === null) return;
    setStep("asking");
    const answer = await fetchFromRelay(massif);
    setShown({ massif, answer });
    setStep("idle");
  };
  const choose = (next: number | null) => setMassif(next);
  const answer = shown && shown.massif === massif ? shown.answer : null;

  return { massif, choose, step, answer, ask };
}

export type FrenchAvalanche = ReturnType<typeof useFrenchAvalanche>;
