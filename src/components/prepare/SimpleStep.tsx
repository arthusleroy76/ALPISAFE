"use client";

import { confirmStep } from "@/domain/prepare/draft";
import type { PrepStepId } from "@/domain/prepare/prep";
import { prepStates } from "@/domain/prepare/states";
import { fr } from "@/i18n/fr";
import { Gate, NeedPlace } from "./Gate";
import { useParcours, useStepVisit } from "./PrepContext";

/** Conditions, Organisation et Repli : leur page existe, avec ce qui est à revoir s'il y en a. */
function Body({ step }: { step: PrepStepId }) {
  useStepVisit(step);
  const { outing, update } = useParcours();
  if (!outing?.prep?.place) return <NeedPlace />;
  const { reasons } = prepStates(outing)[step];
  if (!reasons.length) return null;
  return (
    <div className="stack">
      <p className="notice notice-warn">{reasons.join(" ")}</p>
      <button type="button" className="button" onClick={() => update((now) => confirmStep(now, step))}>{fr.prepare.stillValid}</button>
    </div>
  );
}

export default function SimpleStep({ step }: { step: PrepStepId }) {
  return <Gate><Body step={step} /></Gate>;
}
