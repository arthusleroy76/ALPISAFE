"use client";

import dynamic from "next/dynamic";
import type { PrepStepId } from "@/domain/prepare/prep";

// Chaque page ne charge que son code : la météo et la relecture restent hors des autres.
const MeteoStep = dynamic(() => import("./MeteoStep"));
const RelireStep = dynamic(() => import("./RelireStep"));
const SimpleStep = dynamic(() => import("./SimpleStep"));

export function StepBody({ step }: { step: PrepStepId }) {
  if (step === "meteo") return <MeteoStep />;
  if (step === "relire") return <RelireStep />;
  return <SimpleStep step={step} />;
}
