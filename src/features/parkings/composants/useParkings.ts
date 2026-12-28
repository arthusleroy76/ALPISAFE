import { useRef, useState } from "react";
import type { LatLng } from "@/features/parkings/logique/parkings";
import type { ParkingList } from "@/features/parkings/donnees/parkings";
import type { StopList } from "@/features/parkings/donnees/stops";

export type Search<T extends { status: string }> =
  | { step: "idle" }
  | { step: "asking" | "busy" | "failed"; from: LatLng }
  | { step: "found"; from: LatLng; askedAt: number; list: Extract<T, { status: "ok" }> };

type Answer = { status: "ok" | "busy" | "failed" };

/** Rien ne part sans un geste. Le client n'est chargé qu'à ce moment-là. */
function useOnDemand<T extends Answer>(load: (from: LatLng) => Promise<T>, label: string) {
  const [search, setSearch] = useState<Search<T>>({ step: "idle" });
  const latest = useRef(0);
  const find = async (from: LatLng) => {
    const request = (latest.current += 1);
    setSearch({ step: "asking", from });
    let answer: T | { status: "failed" };
    try {
      answer = await load(from);
    } catch (error) {
      console.warn(label, error);
      answer = { status: "failed" };
    }
    if (request !== latest.current) return;
    setSearch(answer.status === "ok" ? { step: "found", from, askedAt: Date.now(), list: answer as Extract<T, { status: "ok" }> } : { step: answer.status, from });
  };
  return { search, find };
}

const findParkings = async (from: LatLng): Promise<ParkingList> =>
  (await import("@/features/parkings/donnees/parkings")).createParkings().find(from);
const findStops = async (from: LatLng): Promise<StopList> =>
  (await import("@/features/parkings/donnees/stops")).createStops().find(from);

/** Parkings et arrêts de transport d'un même point : deux demandes distinctes, gardées tant que la carte reste ouverte. */
export function useParkings() {
  const parkings = useOnDemand(findParkings, "Recherche de parkings non chargée");
  const stops = useOnDemand(findStops, "Recherche d’arrêts non chargée");
  return { ...parkings, stops };
}

export type Parkings = ReturnType<typeof useParkings>;
