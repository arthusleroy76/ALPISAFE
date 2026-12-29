/**
 * La décision notée à « Relire » : type et lecture défensive, lus par `prep.ts`. Les gestes sont dans
 * `decision-finale.ts`. Aucune valeur importée de `prep.ts`, pour ne pas tourner en rond.
 */
import type { PrepStepId } from "./prep";

/** « Reportée » et « annulée » sont l'état de la sortie ; seules ces deux-là se notent ici. */
/** `choice` à `null` : un report ou une annulation a remplacé le choix, « ce que je change » reste. */
export type FinalDecision = { choice: "maintenue" | "a-adapter" | null; at: number; change: string; step: PrepStepId | null; seen: string };
export const CHANGE_MAX = 600;
export const ADAPT_STEPS = ["lieu", "meteo", "conditions", "organisation", "repli"] as const;

export function decisionField(value: unknown): { decision?: FinalDecision } {
  if (!value || typeof value !== "object") return {};
  const { choice, at, change, step, seen } = value as Record<string, unknown>;
  const known = choice === "maintenue" || choice === "a-adapter";
  if (!known && !(choice === null && typeof change === "string" && change.trim())) return {};
  if (typeof at !== "number" || !Number.isFinite(at) || at <= 0) return {};
  return {
    decision: {
      choice: known ? choice : null,
      at,
      change: typeof change === "string" ? change.slice(0, CHANGE_MAX) : "",
      step: ADAPT_STEPS.find((id) => id === step) ?? null,
      seen: typeof seen === "string" ? seen.slice(0, 200) : "",
    },
  };
}
