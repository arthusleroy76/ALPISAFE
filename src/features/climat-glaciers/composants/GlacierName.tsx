"use client";

import type { Bounds } from "@/shared/trace/stats";
import { askFrame, rowButtonId } from "./frame-request";
import { useHydrated } from "@/shared/hooks/useHydrated";

/** Nom d'un glacier dans le tableau : avec JavaScript, il cadre la carte dessus. */
export function GlacierName({ id, name, bounds }: { id: string; name: string; bounds: Bounds }) {
  if (!useHydrated()) return name;
  return (
    <button type="button" className="button button-quiet button-petit glacier-nom" id={rowButtonId(id)} onClick={() => askFrame({ id, name, bounds })}>
      {name}
    </button>
  );
}
