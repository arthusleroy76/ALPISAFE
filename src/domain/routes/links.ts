/**
 * Adresses qu'AlpiSafe accepte de montrer pour un itinéraire en ligne : la page de l'itinéraire chez sa source,
 * son historique, et le texte de sa licence. Tout le reste est refusé.
 */
export type RouteSource = "c2c" | "osm";

export const SITES = { c2c: "https://www.camptocamp.org", osm: "https://www.openstreetmap.org" } as const;

/** Hôtes des textes de licence : Creative Commons (camptocamp) et Open Data Commons (OpenStreetMap). */
const LICENCE_HOSTS = new Set(["creativecommons.org", "opendatacommons.org"]);

const read = (value: string | null | undefined): URL | null => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.search && !url.hash ? url : null;
  } catch {
    return null;
  }
};

/** La page de l'itinéraire chez sa source, construite depuis son numéro. */
export const pageUrlOf = (source: RouteSource, id: number) => (source === "c2c" ? `${SITES.c2c}/routes/${id}` : `${SITES.osm}/relation/${id}`);

/** Sorties récentes de cet itinéraire chez camptocamp (sorties sous CC BY-NC-ND : lien seulement). */
export const outingsUrlOf = (id: number) => `${SITES.c2c}/outings?r=${id}`;

/** Page publique des sorties de Skitour : son moteur de recherche n'a pas d'adresse stable, aucune recherche n'est construite. */
export const SKITOUR_OUTINGS_URL = "https://skitour.fr/sorties";

export const isPageUrl = (value: string | null | undefined, source: RouteSource, id: number) => value === pageUrlOf(source, id);

/** camptocamp : l'historique de cet itinéraire (« /routes/history/<id>/<langue> ») ; OpenStreetMap : la relation elle-même. */
export function isAttributionUrl(value: string | null | undefined, source: RouteSource, id: number): boolean {
  if (source === "osm") return isPageUrl(value, source, id);
  const url = read(value);
  return !!url && url.origin === SITES.c2c && new RegExp(`^/routes/history/${id}(/[a-z]{2})?$`).test(url.pathname);
}

export function isLicenceUrl(value: string | null | undefined): boolean {
  const url = read(value);
  return !!url && LICENCE_HOSTS.has(url.hostname);
}
