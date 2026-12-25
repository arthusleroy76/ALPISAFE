"use client";

import type { PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { useParcours } from "./PrepContext";
import { SavedLine } from "./SavedLine";
import { useMedia, WIDE_BAR } from "@/shared/hooks/useMedia";

/** À droite de la phrase : le lieu lu par la météo, et la ligne d'enregistrement quand la barre est large. */
export function HeadMeta({ step }: { step: PrepStepId }) {
  const { outing } = useParcours();
  const wide = useMedia(WIDE_BAR);
  return (
    <>
      {step === "meteo" && outing?.prep?.place && <p className="prep-context">{outing.prep.place.name}</p>}
      {wide && outing && <SavedLine />}
    </>
  );
}
