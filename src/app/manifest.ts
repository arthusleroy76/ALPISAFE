import type { MetadataRoute } from "next";

/**
 * Manifeste d'installation (PWA). Icônes tirées du logo provisoire du dépôt (`src/app/icon.svg`, rastérisé
 * dans `public/icon-192.png` et `public/icon-512.png`) : aucun logo inventé. Couleurs du thème « Glacier »
 * en vigueur (`src/design/tokens.ts`) : fond blanc, accent encre.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AlpiSafe — préparer une sortie en montagne",
    short_name: "AlpiSafe",
    description: "Prépare ta sortie en montagne : météo, bulletins d'avalanche, itinéraires, refuges, fiche et trace, chaque donnée avec sa source et sa date.",
    start_url: "/fr",
    scope: "/",
    display: "standalone",
    lang: "fr",
    background_color: "#ffffff",
    theme_color: "#000000",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
