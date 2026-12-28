import { useRef, useState } from "react";
import type { ClosuresAnswer } from "@/features/itineraires/donnees/swiss";

type Lines = Array<Array<{ lat: number; lon: number }>>;
export type ClosureSearch = ClosuresAnswer | "asking" | { status: "unloaded" };

/**
 * Rien ne part sans un geste. La réponse reste attachée au tracé demandé (`key`) et vit au-dessus des blocs :
 * replier le bloc ou changer d'onglet ne la perd pas, et rien ne repart.
 */
export function useClosures() {
  const [answers, setAnswers] = useState(() => new Map<object, ClosureSearch>());
  const latest = useRef(new Map<object, number>());
  const keep = (key: object, answer: ClosureSearch) => setAnswers((now) => new Map(now).set(key, answer));
  const find = async (key: object, lines: Lines) => {
    const request = (latest.current.get(key) ?? 0) + 1;
    latest.current.set(key, request);
    keep(key, "asking");
    let answer: ClosureSearch;
    try {
      const { createSwiss } = await import("@/features/itineraires/donnees/swiss");
      answer = await createSwiss().closures(lines);
    } catch (error) {
      console.warn("Recherche de fermetures non chargée", error);
      answer = { status: "unloaded" };
    }
    if (request === latest.current.get(key)) keep(key, answer);
  };
  return { of: (key: object) => answers.get(key) ?? null, find };
}

export type Closures = ReturnType<typeof useClosures>;
