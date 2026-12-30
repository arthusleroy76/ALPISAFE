import type { NextConfig } from "next";
import { createProviders } from "./src/shared/providers";
import { contentSecurityPolicy } from "./src/shared/securite/csp";

/** Les fournisseurs lus comme dans l'application (mêmes variables `NEXT_PUBLIC_*`) : la politique suit leurs adresses. */
const csp = contentSecurityPolicy(createProviders(process.env), { dev: process.env.NODE_ENV === "development" });

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Les fournisseurs de cartes ne reçoivent que l'origine du site, jamais l'adresse complète d'une page.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // Géolocalisation ouverte pour ce site seulement, et seulement après le bouton « Enregistrer ma trace ».
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
  { key: "Content-Security-Policy", value: csp },
];

const nextConfig: NextConfig = {
  // Un second build des parcours (fournisseurs coupés) se range à part, sans toucher à `.next`.
  // Son propre fichier TypeScript, que Next complète à sa guise : celui du projet ne bouge pas.
  ...(process.env.ALPISAFE_DIST_DIR && { distDir: process.env.ALPISAFE_DIST_DIR, typescript: { tsconfigPath: "tsconfig.parcours.json" } }),
  // Seul un oui ou non part dans le navigateur, jamais la clé : sans elle, la partie Skitour n'existe pas.
  env: { SKITOUR_ON: process.env.SKITOUR_API_KEY?.trim() ? "true" : "" },
  cacheComponents: true,
  partialPrefetching: true,
  // Le cache de Turbopack, gardé d'un build à l'autre, a servi une ancienne feuille de style avec le nouveau code
  // (en ligne le 30/12/2026, et sur une machine avant) : chaque build repart de zéro.
  experimental: { turbopackFileSystemCacheForBuild: false },
  poweredByHeader: false,
  // Une seule version de chaque page : toujours sous le préfixe de langue.
  async redirects() {
    return [
      { source: "/", destination: "/fr", permanent: true },
      // La première page du parcours porte le lieu ; `?sortie=` suit la redirection.
      { source: "/fr/preparer/lieu", destination: "/fr/preparer", permanent: true },
      // Anciens liens à onglet : la carte complète a déménagé, les paramètres suivent.
      { source: "/fr/carte", has: [{ type: "query", key: "onglet" }], destination: "/fr/carte/outils", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Page des proches d'un partage en direct : jamais gardée en cache, et aucune adresse transmise en quittant la page.
      { source: "/fr/suivi", headers: [{ key: "Cache-Control", value: "no-store" }, { key: "Referrer-Policy", value: "no-referrer" }] },
      // Service worker : jamais en cache long, sinon une nouvelle version resterait invisible (`docs/superpowers/specs/2026-12-21-hors-ligne-design.md`).
      { source: "/sw.js", headers: [{ key: "Content-Type", value: "application/javascript; charset=utf-8" }, { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
