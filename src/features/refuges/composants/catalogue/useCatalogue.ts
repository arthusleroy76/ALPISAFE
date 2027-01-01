"use client";

import { useEffect, useState } from "react";
import { createCatalogue } from "@/features/refuges/donnees/catalogue";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";

const catalogue = createCatalogue();

/** La fiche complète d'un point, hors rendu : au geste de la personne. */
export const readStructure = (id: string, near: { lat: number; lng: number }) => catalogue.structure(id, near);

export type Loaded = { status: "loading" } | { status: "failed" } | { status: "ok"; points: Point[]; dataDate: string | null; cells: Record<string, number>; moved: Record<string, string> };

export function usePoints(): { data: Loaded; retry: () => void } {
  const [data, setData] = useState<Loaded>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let dropped = false;
    void catalogue.points().then((result) => !dropped && setData(result));
    return () => void (dropped = true);
  }, [attempt]);
  return {
    data,
    retry: () => {
      setData({ status: "loading" });
      setAttempt((n) => n + 1);
    },
  };
}

export type SheetState = { status: "loading" } | { status: "failed" } | { status: "missing" } | { status: "ok"; structure: Structure };

/** Seule la réponse de la dernière fiche demandée est affichée. */
export function useStructure(id: string | null, point: Point | undefined, data: Loaded): { sheet: SheetState; retry: () => void } {
  const [answer, setAnswer] = useState<{ id: string; attempt: number; result: SheetState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!id || !point) return;
    let dropped = false;
    void catalogue.structure(id, point).then((result) => !dropped && setAnswer({ id, attempt, result }));
    return () => void (dropped = true);
  }, [id, point, attempt]);

  let sheet: SheetState = { status: "loading" };
  if (data.status === "failed") sheet = { status: "failed" };
  else if (data.status === "ok" && !point) sheet = { status: "missing" };
  else if (answer && answer.id === id && answer.attempt === attempt) sheet = answer.result;
  return { sheet, retry: () => setAttempt((n) => n + 1) };
}
