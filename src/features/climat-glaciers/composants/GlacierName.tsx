"use client";

import type { Bounds } from "@/shared/trace/stats";
import { askFrame } from "./frame-request";
import { useHydrated } from "./useHydrated";

/** Nom d'un glacier dans le tableau : avec JavaScript, il cadre la carte dessus. */
export function GlacierName({ name, bounds }: { name: string; bounds: Bounds }) {
  if (!useHydrated()) return name;
  return (
    <button type="button" className="glacier-nom" onClick={() => askFrame(bounds)}>
      {name}
    </button>
  );
}
