"use client";

import { useState } from "react";
import type { ParsedGpx } from "@/shared/gpx/types";
import type { Checkpoint } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import type { Item } from "@/features/preparation-sorties/logique/sortie/checklist";
import type { KeptHut } from "@/features/preparation-sorties/logique/sortie/huts";
import type { Line } from "@/features/preparation-sorties/logique/sortie/pack";
import { EMPTY_DETAILS, type Details } from "@/features/preparation-sorties/logique/sortie/details";
import { EMPTY_RATING, type Rating, type TrackRating } from "@/features/preparation-sorties/logique/sortie/rating";
import type { Done, SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { readFromDevice } from "@/features/preparation-sorties/donnees/outing-store";
import { DEFAULT_TIMING, type Timing } from "@/features/preparation-sorties/logique/sortie/schedule";
import type { TrackPrep } from "@/features/preparation-sorties/logique/sortie/swap";
import type { OutingStatus } from "@/features/preparation-sorties/logique/sortie/status";
import type { Prep } from "@/features/preparation-sorties/logique/parcours/prep";
import { parseStep, STEP_PARAM, type StepId } from "@/features/preparation-sorties/logique/sortie/steps";
import { EMPTY_PLAN_B, type PlanB } from "@/features/preparation-sorties/logique/sortie/turnaround";

export type LoadedVariant = { gpx: ParsedGpx; fileName: string; text: string; demo?: boolean; prep?: TrackPrep; rating?: TrackRating };

export type OutingState = {
  title: string;
  /** Identifiant de la sortie enregistrée dont vient l'écran, ou `null` tant qu'elle n'est gardée nulle part. */
  savedId: string | null;
  /** La version gardée sur l'appareil que cet écran a lue ou écrite en dernier : la base de la fusion à l'enregistrement. */
  base: SavedOuting | null;
  /** Compte les ouvertures d'une sortie gardée : la référence des changements repart à chacune. */
  opened: number;
  /** Où en est le projet : en préparation, reporté, annulé ou fait. */
  status: OutingStatus;
  /** Noté depuis « Mes préparations » : la carte le transporte sans y toucher. */
  done: Done | null;
  /** La sortie faite dont celle-ci repart : transportée de même. */
  from?: string;
  /** Transportés sans y toucher, comme le reste : voir `record.ts`. */
  editedAt?: string;
  recordedAt?: string;
  timing: Timing;
  checkpoints: Checkpoint[];
  /** Repères du fichier trop éloignés de la trace pour avoir une heure de passage. */
  tooFar: number;
  variant: LoadedVariant | null;
  variantError: string | null;
  planB: PlanB;
  rating: Rating;
  details: Details;
  checklist: Item[];
  pack: Line[];
  /** Refuges notés depuis la recherche, avec leurs faits copiés ce jour-là. */
  huts: KeptHut[];
  /** Identifiants des points de passage où la personne dort : une étape se termine à chacun. */
  nights: string[];
  /** Heure de départ de chaque jour, « HH:MM », vide si non notée. */
  dayStarts: string[];
  /** Ce que le parcours guidé a noté : la carte le transporte sans y toucher. */
  prep: Prep | null;
  /** L'étape de « Préparer » ouverte : elle reste la même quand on change d'onglet. */
  step: StepId;
};

export const EMPTY_OUTING: OutingState = {
  title: "", savedId: null, base: null, opened: 0, status: "preparation", done: null, timing: DEFAULT_TIMING, checkpoints: [], tooFar: 0, variant: null, variantError: null, planB: EMPTY_PLAN_B, rating: EMPTY_RATING,
  details: EMPTY_DETAILS, checklist: [], pack: [], huts: [], nights: [], dayStarts: [], prep: null, step: "objectif",
};

let openings = 0;

/** Ce que la carte reprend d'une sortie gardée ; la variante, à relire du fichier, est ajoutée par l'appelant. */
export function stateOfSaved(saved: SavedOuting) {
  const { title, status, done, from, editedAt, recordedAt, timing, checkpoints, tooFar, planB, rating, details, checklist, pack, huts, nights, dayStarts, prep } = saved;
  return { title, savedId: saved.id, base: saved, status, done, from, editedAt, recordedAt, timing, checkpoints, tooFar, planB, rating, details, checklist, pack, huts, nights, dayStarts, prep };
}

/** Tout ce que la personne prépare autour de la trace affichée. */
export function useOuting() {
  const [state, setState] = useState<OutingState>(() => ({ ...EMPTY_OUTING, step: typeof window === "undefined" ? "objectif" : parseStep(new URLSearchParams(location.search).get(STEP_PARAM)) }));
  const update = (patch: Partial<OutingState> | ((now: OutingState) => Partial<OutingState>)) =>
    setState((now) => ({ ...now, ...(typeof patch === "function" ? patch(now) : patch) }));
  /** Nouvelle trace : seules les vitesses de marche, propres à la personne, sont gardées. */
  const startFrom = (title: string, checkpoints: Checkpoint[], tooFar: number) =>
    setState((now) => ({ ...EMPTY_OUTING, step: now.step, timing: { ...DEFAULT_TIMING, pace: now.timing.pace }, title, checkpoints, tooFar }));
  const restore = (next: Omit<OutingState, "variantError" | "step" | "opened">) => {
    const opened = ++openings;
    // Une copie venue du compte n'a pas été lue ici : elle n'a pas de base, et l'enregistrer remplace ce qui est gardé.
    const base = next.base && readFromDevice(next.base) ? next.base : null;
    setState((now) => ({ ...next, base, opened, variantError: null, step: now.step }));
  };
  const clear = () => setState((now) => ({ ...EMPTY_OUTING, step: now.step, timing: { ...DEFAULT_TIMING, pace: now.timing.pace } }));
  return { ...state, update, startFrom, restore, clear };
}

export type Outing = ReturnType<typeof useOuting>;
