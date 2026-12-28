/**
 * Politique de sécurité du contenu (CSP), posée sur toutes les pages par `next.config.ts`.
 * Sans nonce : les pages sont rendues à l'avance, et deux petits scripts en ligne (thème, données structurées)
 * exigent `'unsafe-inline'`. Ce qui protège vraiment ici : le navigateur ne peut parler qu'aux fournisseurs
 * déclarés dans `providers`, aucun objet ni cadre, et la page ne peut pas être encadrée ailleurs.
 */
import type { Providers } from "@/shared/providers";

/** Images des webcams, servies par Windy (le relais ne renvoie que leurs adresses). */
const WEBCAM_IMAGES = "https://imgproxy.windy.com";

/** Tuiles du radar RainViewer : l'hôte vient de sa réponse JSON, jamais un autre (`src/features/meteo-avalanches/meteo/logique/layers.ts`). */
const RAINVIEWER_TILES = "https://tilecache.rainviewer.com";

const originOf = (address: string): string | null => {
  try {
    // Les gabarits de tuiles portent des accolades : l'origine se lit avant elles.
    return new URL(address.replace(/\{[^}]*\}/g, "0")).origin;
  } catch {
    return null;
  }
};

/** Origines que le navigateur appelle directement. camptocamp, Overpass, le SLF, Météo-France et Windy passent par le serveur. */
export function browserOrigins(providers: Providers): string[] {
  const addresses = [
    providers.vector.tilejson,
    providers.vector.glyphs,
    providers.terrain.enabled && providers.terrain.tiles,
    providers.ign.enabled && providers.ign.tiles,
    providers.slopes.enabled && providers.slopes.tiles,
    ...[providers.ignPhoto, providers.ignTraces, providers.ignRelief, providers.swissMap, providers.swissPhoto, providers.swissSki, providers.swissSnowshoe].map((layer) => layer.enabled && layer.tiles),
    providers.weather.enabled && providers.weather.url,
    providers.ensemble.enabled && providers.ensemble.url,
    providers.refuges.enabled && providers.refuges.url,
    providers.ignRoads.enabled && providers.ignRoads.url,
    providers.bolzanoRoads.enabled && providers.bolzanoRoads.url,
    providers.routes.ch.enabled && providers.routes.ch.url,
    providers.departures.enabled && providers.departures.url,
    providers.zones.ch.enabled && providers.zones.ch.url,
    providers.zones.fr.enabled && providers.zones.fr.url,
    providers.zones.frWfs.enabled && providers.zones.frWfs.url,
    providers.zones.bolzano.enabled && providers.zones.bolzano.url,
    providers.search.ign.enabled && providers.search.ign.url,
    providers.search.osm.enabled && providers.search.osm.url,
    providers.dwdWms.enabled && providers.dwdWms.url,
    providers.rainviewer.enabled && providers.rainviewer.url,
    providers.gibs.enabled && providers.gibs.url,
  ];
  const origins = addresses.flatMap((address) => (address ? [originOf(address)] : [])).filter((origin): origin is string => !!origin && origin !== "null");
  return [...new Set(origins)];
}

export function contentSecurityPolicy(providers: Providers, { dev }: { dev: boolean }): string {
  const connect = browserOrigins(providers);
  // Les tuiles satellite d'EUMETView sont lues par la carte comme des données : connect-src seulement. Vu sans violation dans Chromium (18/12/2026) ; Safari et Firefox non vus.
  const eumetview = providers.eumetview.enabled ? [originOf(providers.eumetview.url)].filter((origin): origin is string => !!origin && origin !== "null") : [];
  // Supabase ne sert aucune image : son origine n'ouvre que connect-src, jamais img-src.
  const accountsOrigin = providers.accounts.enabled ? originOf(providers.accounts.url) : null;
  const accounts = accountsOrigin ? [accountsOrigin] : [];
  // data.geo.admin.ch héberge bien d'autres jeux : seul le dossier des stations est ouvert (« / » final : préfixe).
  const meteoSwiss = providers.meteoSwiss.enabled ? [`${providers.meteoSwiss.url}/`] : [];
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // React n'utilise eval qu'en développement.
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    // La carte dessine ses tuiles en blob: ; les fonds raster et les webcams sont des images distantes.
    "img-src": ["'self'", "data:", "blob:", ...connect, WEBCAM_IMAGES, ...(providers.rainviewer.enabled ? [RAINVIEWER_TILES] : [])],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", ...connect, ...meteoSwiss, ...accounts, ...eumetview, ...(providers.rainviewer.enabled ? [RAINVIEWER_TILES] : []), ...(dev ? ["ws:"] : [])],
    // MapLibre et le calcul des courbes de niveau tournent dans des workers.
    "worker-src": ["'self'", "blob:"],
    "child-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "frame-src": ["'none'"],
    "manifest-src": ["'self'"],
  };
  return Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`).join("; ");
}
