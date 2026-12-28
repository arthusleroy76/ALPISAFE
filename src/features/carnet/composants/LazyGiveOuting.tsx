"use client";

import dynamic from "next/dynamic";
import { frCarnet } from "@/shared/i18n/fr-carnet";

/** Sans réseau, le morceau peut manquer : on le dit au lieu de faire tomber la page. */
export const LazyGiveOuting = dynamic(
  () => import("./GiveOuting").catch(() => ({ default: () => <p className="hint">{frCarnet.giveMissing}</p> })),
  // Sans frontière à lui, le chargement suspend la page entière et le clavier perd sa place.
  { loading: () => null },
);
