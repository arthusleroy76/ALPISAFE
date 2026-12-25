import { useRef, useState } from "react";
import { createSki, type SkiList } from "@/features/domaines-skiables/donnees/ski";

/** Le même tableau vide à chaque rendu : la carte ne recalcule pas son style pour rien. */
const NONE: Array<Array<[number, number]>> = [];

export type SkiSearch = { step: "idle" } | { step: "asking" } | { step: "busy" | "failed" } | { step: "found"; list: Extract<SkiList, { status: "ok" }> };

/** Rien ne part sans un geste ; rien n'est gardé après la page. */
export function useSki() {
  const [client] = useState(() => createSki());
  const [search, setSearch] = useState<SkiSearch>({ step: "idle" });
  const latest = useRef(0);
  const find = async (center: { lat: number; lng: number }) => {
    const request = (latest.current += 1);
    setSearch({ step: "asking" });
    const answer = await client.find(center);
    if (request !== latest.current) return;
    setSearch(answer.status === "ok" ? { step: "found", list: answer } : { step: answer.status });
  };
  const clear = () => {
    latest.current += 1;
    setSearch({ step: "idle" });
  };
  /** Les pistes restent sur la carte tant qu'une réponse est affichée. */
  const pistes = search.step === "found" ? search.list.answer.pistes : NONE;
  return { search, find, clear, pistes };
}

export type Ski = ReturnType<typeof useSki>;
