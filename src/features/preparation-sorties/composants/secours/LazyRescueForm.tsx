"use client";

import dynamic from "next/dynamic";
import { frSecours } from "@/shared/i18n/fr-secours";

/** Sans réseau, le morceau peut manquer : on le dit au lieu de faire tomber la page. */
export const LazyRescueForm = dynamic(
  () => import("./RescueForm").catch(() => ({ default: () => <p className="hint">{frSecours.form.missing}</p> })),
  { loading: () => null },
);
