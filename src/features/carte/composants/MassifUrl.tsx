"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent } from "react";
import type { Massif } from "@/features/massifs/massifs";
import { massifBySlug } from "@/features/massifs/page";

/** `/fr/carte?massif=ecrins` : une fois la carte prête, elle se pose sur le point de vue du massif. */
export function MassifUrl({ ready, onMassif }: { ready: boolean; onMassif: (massif: Massif) => void }) {
  const params = useSearchParams();
  const go = useEffectEvent(onMassif);
  const slug = params.get("massif");
  useEffect(() => {
    const massif = ready && slug ? massifBySlug(slug) : null;
    if (massif) go(massif);
  }, [ready, slug]);
  return null;
}
