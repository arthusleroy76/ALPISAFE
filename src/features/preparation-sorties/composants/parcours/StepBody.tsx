"use client";

import dynamic from "next/dynamic";
import type { PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";

// Chaque page ne charge que son code : la météo et la relecture restent hors des autres.
const MeteoStep = dynamic(() => import("./MeteoStep"));
const RelireStep = dynamic(() => import("@/features/preparation-sorties/composants/relecture/RelireStep"));
const ConditionsStep = dynamic(() => import("./ConditionsStep"));
const OrganisationStep = dynamic(() => import("./OrganisationStep"));
const RepliStep = dynamic(() => import("./RepliStep"));

export function StepBody({ step, braAvailable }: { step: Exclude<PrepStepId, "lieu">; braAvailable: boolean }) {
  if (step === "meteo") return <MeteoStep />;
  if (step === "relire") return <RelireStep />;
  if (step === "conditions") return <ConditionsStep braAvailable={braAvailable} />;
  if (step === "organisation") return <OrganisationStep />;
  return <RepliStep />;
}
