import { useRef, useState } from "react";
import type { Segments } from "@/features/zones-protegees/logique/geometry";
import type { ZoneAnswer } from "@/features/zones-protegees/donnees/zones";

export type ZoneSearch =
  | { step: "idle" }
  | { step: "asking" | "failed"; segments: Segments }
  | { step: "found"; segments: Segments; askedAt: number; answer: ZoneAnswer };

/** Rien ne part sans un geste. La réponse reste attachée au tracé demandé : un autre tracé ne l'affiche pas. */
export function useZones() {
  const [search, setSearch] = useState<ZoneSearch>({ step: "idle" });
  const latest = useRef(0);
  const find = async (segments: Segments) => {
    const request = (latest.current += 1);
    setSearch({ step: "asking", segments });
    let next: ZoneSearch;
    try {
      const { createZones } = await import("@/features/zones-protegees/donnees/zones");
      next = { step: "found", segments, answer: await createZones().find(segments), askedAt: Date.now() };
    } catch (error) {
      console.warn("Recherche de zones protégées non chargée", error);
      next = { step: "failed", segments };
    }
    if (request === latest.current) setSearch(next);
  };
  return { search, find };
}

export type Zones = ReturnType<typeof useZones>;
