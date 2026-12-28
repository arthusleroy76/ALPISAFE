import { useRef, useState } from "react";
import type { LatLng } from "@/features/routes-et-cols/logique/events";
import type { Roads } from "@/features/routes-et-cols/donnees/roads";

export type RoadSearch =
  | { step: "idle" }
  | { step: "asking" | "failed"; from: LatLng }
  | { step: "found"; from: LatLng; askedAt: number; roads: Roads };

/** Rien ne part sans un geste. Le client n'est chargé qu'à ce moment-là. */
export function useRoads() {
  const [search, setSearch] = useState<RoadSearch>({ step: "idle" });
  const latest = useRef(0);
  const find = async (from: LatLng) => {
    const request = (latest.current += 1);
    setSearch({ step: "asking", from });
    let next: RoadSearch;
    try {
      const { createRoads } = await import("@/features/routes-et-cols/donnees/roads");
      next = { step: "found", from, roads: await createRoads().find(from), askedAt: Date.now() };
    } catch (error) {
      console.warn("Recherche des événements routiers non chargée", error);
      next = { step: "failed", from };
    }
    if (request === latest.current) setSearch(next);
  };
  return { search, find };
}

export type RoadsNearby = ReturnType<typeof useRoads>;
