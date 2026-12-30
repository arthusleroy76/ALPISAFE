"use client";

import { confirmStep } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { fr } from "@/shared/i18n/fr";
import { useParcours } from "./PrepContext";

/** Replace le focus quand l'élément actionné disparaît. Les pages quittées restent dans le DOM, cachées. */
export function focusShown(selector: string) {
  [...document.querySelectorAll<HTMLElement>(selector)].find((element) => element.getClientRects().length)?.focus();
}

/** Ce qui est « à revoir » sur la page, et le geste qui dit que ça vaut toujours. */
export function Reasons({ step }: { step: PrepStepId }) {
  const { outing, update } = useParcours();
  const reasons = outing ? prepStates(outing)[step].reasons : [];
  if (!reasons.length) return null;
  return (
    <div className="prep-reasons">
      <div className="notice notice-warn">{reasons.map((reason) => <p key={reason}>{reason}</p>)}</div>
      <button type="button" className="button" data-tone="valide" onClick={() => {
        update((now) => confirmStep(now, step));
        focusShown(".prep-head h1");
      }}>{fr.prepare.stillValid}</button>
    </div>
  );
}
