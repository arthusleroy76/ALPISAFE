"use client";

import { usePathname } from "next/navigation";

/** L'accueil est toujours de nuit : ce repère dans l'en-tête applique la palette noire (voir `nightCss`). */
export function NightMarker() {
  return usePathname() === "/fr" ? <span data-nuit="" hidden /> : null;
}
