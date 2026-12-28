/**
 * Le client des itinéraires, chargé à la première recherche ou fiche : « Préparer » ne le porte pas au chargement.
 * Un morceau qui ne se charge pas est dit, rien n’étant parti : jamais une source muette ni une recherche bloquée.
 */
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
    async list(center, activity, onMore) {
      try {
        return await (await client()).list(center, activity, onMore);
      } catch {
        return { routes: [], missing: [], busy: [], asked: [], copies: 0, swissCut: 0, waysCut: false, unloaded: true, askedAt: Date.now() };
      }
    },
    search: (query, activity) => client().then((c) => c.search(query, activity), () => failed),
    details: (summary, area) => client().then((c) => c.details(summary, area), () => failed),
  };
}
