import { useRef, useState } from "react";
import type { LatLng } from "@/features/parkings/logique/parkings";
import type { ParkingList } from "@/features/parkings/donnees/parkings";

export type ParkingSearch =
  | { step: "idle" }
  | { step: "asking" | "busy" | "failed"; from: LatLng }
  | { step: "found"; from: LatLng; askedAt: number; list: Extract<ParkingList, { status: "ok" }> };

/** Rien ne part sans un geste. Le client n'est chargé qu'à ce moment-là. */
export function useParkings() {
  const [search, setSearch] = useState<ParkingSearch>({ step: "idle" });
  const latest = useRef(0);
  const find = async (from: LatLng) => {
    const request = (latest.current += 1);
    setSearch({ step: "asking", from });
    let answer: ParkingList;
    try {
      const { createParkings } = await import("@/features/parkings/donnees/parkings");
      answer = await createParkings().find(from);
    } catch (error) {
      console.warn("Recherche de parkings non chargée", error);
      answer = { status: "failed" };
    }
    if (request !== latest.current) return;
    setSearch(answer.status === "ok" ? { step: "found", from, askedAt: Date.now(), list: answer } : { step: answer.status, from });
  };
  return { search, find };
}

export type Parkings = ReturnType<typeof useParkings>;
