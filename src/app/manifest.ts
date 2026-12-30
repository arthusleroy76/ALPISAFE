import type { MetadataRoute } from "next";
import { getDirection } from "@/ui/styles/directions";
import { ACTIVE_DIRECTION } from "@/ui/styles/tokens";

/**
 * Manifeste d'installation (PWA). Icônes tirées du logo provisoire du dépôt (`src/app/icon.svg`, rastérisé
 * dans `public/icon-192.png` et `public/icon-512.png`) : aucun logo inventé. Couleurs tirées de la
 * palette claire en vigueur (`src/ui/styles/tokens.ts`).
 */
export default function manifest(): MetadataRoute.Manifest {
  const { bg, accent } = getDirection(ACTIVE_DIRECTION).light;
  return {
    name: "AlpiSafe : préparer une sortie en montagne",
    short_name: "AlpiSafe",
    description: "Prépare ta sortie en montagne : météo, bulletins d'avalanche, itinéraires, refuges, fiche et trace, chaque donnée avec sa source et sa date.",
    start_url: "/fr",
    scope: "/",
    display: "standalone",
    lang: "fr",
    background_color: bg,
    theme_color: accent,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
