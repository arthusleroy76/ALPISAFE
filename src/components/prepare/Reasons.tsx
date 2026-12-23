"use client";

import { confirmStep } from "@/domain/prepare/draft";
import type { PrepStepId } from "@/domain/prepare/prep";
import { prepStates } from "@/domain/prepare/states";
import { fr } from "@/i18n/fr";
import { useParcours } from "./PrepContext";

/** Ce qui est « à revoir » sur la page, et le geste qui dit que ça vaut toujours. */
export function Reasons({ step }: { step: PrepStepId }) {
  const { outing, update } = useParcours();
  const reasons = outing ? prepStates(outing)[step].reasons : [];
  if (!reasons.length) return null;
  return (
    <div className="prep-reasons">
      <div className="notice notice-warn">{reasons.map((reason) => <p key={reason}>{reason}</p>)}</div>
      <button type="button" className="button" onClick={() => update((now) => confirmStep(now, step))}>{fr.prepare.stillValid}</button>
    </div>
  );
}
