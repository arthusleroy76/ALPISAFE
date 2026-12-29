/** Les étapes à voir d'une sortie gardée, d'après `states.ts`. Aucun compte, aucun pourcentage, aucun « prêt ». */
import { PREP_STEPS, type PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frReste as t } from "@/shared/i18n/fr-reste";

export type ToSee = { id: PrepStepId; label: string; word: string; detail: string };

export function stepsToSee(outing: SavedOuting): ToSee[] {
  const states = prepStates(outing);
  return PREP_STEPS.flatMap(({ id, label }) => {
    const { state, word, detail } = states[id];
    return id === "relire" || state === "renseignee" || state === "verifiee" ? [] : [{ id, label, word, detail }];
  });
}

export function remainingLine(outing: SavedOuting): string {
  const steps = stepsToSee(outing).map((step) => step.label);
  return steps.length ? t.line(steps.join(", ")) : "";
}
