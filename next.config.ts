import type { NextConfig } from "next";
import { createProviders } from "./src/providers";
import { contentSecurityPolicy } from "./src/security/csp";

/** Les fournisseurs lus comme dans l'application (mêmes variables `NEXT_PUBLIC_*`) : la politique suit leurs adresses. */
const csp = contentSecurityPolicy(createProviders(process.env), { dev: process.env.NODE_ENV === "development" });

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Les fournisseurs de cartes ne reçoivent que l'origine du site, jamais l'adresse complète d'une page.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // La géolocalisation sera ouverte avec le partage de position, sur action explicite.
  { key: "Permissions-Policy", value: "geolocation=(), camera=(), microphone=()" },
  { key: "Content-Security-Policy", value: csp },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Une seule version de chaque page : toujours sous le préfixe de langue.
  async redirects() {
    return [{ source: "/", destination: "/fr", permanent: true }];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
