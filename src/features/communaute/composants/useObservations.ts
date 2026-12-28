"use client";

import { useCallback, useEffect, useState } from "react";
import { listObservations } from "@/features/communaute/donnees/carnet";
import type { Observation } from "@/features/communaute/logique/observation";

export type CarnetList = { status: "loading" | "ready" | "error"; list: Observation[] };

/** Le carnet relu à l'ouverture de l'écran, puis à la demande. */
export function useObservations() {
  const [carnet, setCarnet] = useState<CarnetList>({ status: "loading", list: [] });
  const reload = useCallback(
    () =>
      listObservations().then(
        (list) => setCarnet({ status: "ready", list }),
        (error) => {
          console.warn("Carnet d’observations illisible", error);
          setCarnet({ status: "error", list: [] });
        },
      ),
    [],
  );
  useEffect(() => void reload(), [reload]);
  return { ...carnet, reload };
}
