"use client";

import dynamic from "next/dynamic";

/** Chargé après la liste, comme « Reste à voir » : un carnet vide ne paie ni la lecture des traces ni les massifs. */
export const LazyCarnetFollow = dynamic(() => import("./CarnetFollow").catch(() => ({ default: () => null })), { loading: () => null });
