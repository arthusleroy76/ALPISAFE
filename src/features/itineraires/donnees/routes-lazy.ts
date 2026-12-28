/**
 * Le client des itinéraires, chargé à la première recherche ou fiche : « Préparer » ne le porte pas au chargement.
 * Un morceau qui ne se charge pas rend les sources manquantes, jamais une recherche bloquée.
 */
import { providers } from "@/shared/providers";
import type { createRoutes } from "./routes";

type Client = ReturnType<typeof createRoutes>;

export function lazyRoutes(load: () => Promise<{ createRoutes: typeof createRoutes }> = () => import("./routes")): Client {
  let loaded: Promise<Client> | null = null;
  const client = () =>
    (loaded ??= load().then((module) => module.createRoutes()).catch((error) => {
      loaded = null;
      console.warn("Recherche d’itinéraires non chargée", error);
      throw error;
    }));
  const failed = { status: "failed" as const };
  return {
    async list(center, activity) {
      try {
        return await (await client()).list(center, activity);
      } catch {
        const missing = (["c2c", "osm", "ch"] as const).filter((source) => providers.routes[source].enabled);
        return { routes: [], missing, busy: [], asked: [], copies: 0, swissCut: 0, waysCut: false, askedAt: Date.now() };
      }
    },
    search: (query, activity) => client().then((c) => c.search(query, activity), () => failed),
    details: (summary, area) => client().then((c) => c.details(summary, area), () => failed),
  };
}
