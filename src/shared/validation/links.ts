/**
 * Adresses qu'AlpiSafe accepte de montrer pour un itinéraire en ligne : la page de l'itinéraire chez sa source,
 * son historique, et le texte de sa licence. Tout le reste est refusé.
 */
/** « osm » : une relation (sentier balisé) ; « osm-way » : un chemin seul (via ferrata, ski de randonnée) ; « ch » : La Suisse à pied. */
export type RouteSource = "c2c" | "osm" | "osm-way" | "ch" | "off";
export const isRouteSource = (value: unknown): value is RouteSource => value === "c2c" || value === "osm" || value === "osm-way" || value === "ch" || value === "off";

/** Sentiers officiels (« off ») : la centaine de millions du numéro dit le jeu, dans cet ordre. */
export type OfficialKey = "paca" | "hg" | "nav";
const OFFICIAL_PAGES = [
  "https://www.data.gouv.fr/datasets/parcs-naturels-regionaux-itineraires-de-randonnees-a-pied-a-velo-a-vtt-et-a-cheval-publie-dans-chemins-des-parcs",
  "https://data.haute-garonne.fr/explore/dataset/itineraires-promenades-randonnees-haute-garonne/",
  "https://idena.navarra.es/metadata/spaSITNADOTACI_Lin_GR11.xml",
];
/** Aucun de ces jeux n'a de page par itinéraire : le numéro suit la page du jeu, après « # ». */
export const officialPageUrl = (id: number) => `${OFFICIAL_PAGES[Math.floor(id / 1e8) - 1]}#${id}`;

export const SITES = { c2c: "https://www.camptocamp.org", osm: "https://www.openstreetmap.org", ch: "https://map.geo.admin.ch" } as const;

/** Hôtes des textes de licence : Creative Commons (camptocamp, Navarre), Open Data Commons (OpenStreetMap), swisstopo, Etalab (France). */
const LICENCE_HOSTS = new Set(["creativecommons.org", "opendatacommons.org", "www.swisstopo.admin.ch", "www.etalab.gouv.fr"]);

const read = (value: string | null | undefined): URL | null => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.search && !url.hash ? url : null;
  } catch {
    return null;
  }
};

/** Licences des sources, quand la fiche n'en a pas laissé l'adresse. */
export const LICENCE_URLS = {
  c2c: "https://creativecommons.org/licenses/by-sa/3.0/",
  osm: "https://opendatacommons.org/licenses/odbl/1-0/",
  "osm-way": "https://opendatacommons.org/licenses/odbl/1-0/",
  ch: "https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices",
  off: "",
} as const;

/** La page de l'itinéraire chez sa source, construite depuis son numéro. */
export const pageUrlOf = (source: RouteSource, id: number) => {
  if (source === "c2c") return `${SITES.c2c}/routes/${id}`;
  if (source === "off") return officialPageUrl(id);
  if (source === "ch") return `${SITES.ch}/?ch.astra.wanderland=${swissFeatureId(id)}&lang=fr`;
  return `${SITES.osm}/${source === "osm" ? "relation" : "way"}/${id}`;
};

/** Le numéro d'AlpiSafe porte l'itinéraire et son étape : 2703 pour l'objet « 27.03 » de geo.admin.ch. */
export const swissFeatureId = (id: number) => `${Math.floor(id / 100)}.${String(id % 100).padStart(2, "0")}`;

/** Nom du fichier GPX d'un itinéraire : il dit d'où il vient. */
export const routeFileName = (source: RouteSource, id: number) => `${source === "c2c" ? "camptocamp" : source === "ch" ? "suisse-a-pied" : source === "off" ? "sentier-officiel" : "openstreetmap"}-${id}.gpx`;

/** Sorties récentes de cet itinéraire chez camptocamp (sorties sous CC BY-NC-ND : lien seulement). */
export const outingsUrlOf = (id: number) => `${SITES.c2c}/outings?r=${id}`;

/** Page publique des sorties de Skitour : son moteur de recherche n'a pas d'adresse stable, aucune recherche n'est construite. */
export const SKITOUR_OUTINGS_URL = "https://skitour.fr/sorties";

/** La page qui nomme les auteurs : l'historique chez camptocamp, l'objet lui-même ailleurs. */
export const historyUrlOf = (source: RouteSource, id: number) => (source === "c2c" ? `${SITES.c2c}/routes/history/${id}/fr` : pageUrlOf(source, id));

/** Le numéro d'une adresse de page gardée ; `null` si ce n'est pas la page d'un itinéraire de cette source. */
export function routeIdOf(source: RouteSource, url: string | null): number | null {
  const id = source === "ch" ? Math.round(Number(url?.match(/wanderland=(\d+\.\d{2})&/)?.[1]) * 100) : Number(url?.split(source === "off" ? "#" : "/").pop());
  return Number.isInteger(id) && id > 0 && url === pageUrlOf(source, id) ? id : null;
}

export const isPageUrl = (value: string | null | undefined, source: RouteSource, id: number) => value === pageUrlOf(source, id);

/** camptocamp : l'historique de cet itinéraire (« /routes/history/<id>/<langue> ») ; ailleurs : la page elle-même. */
export function isAttributionUrl(value: string | null | undefined, source: RouteSource, id: number): boolean {
  if (source !== "c2c") return isPageUrl(value, source, id);
  const url = read(value);
  return !!url && url.origin === SITES.c2c && new RegExp(`^/routes/history/${id}(/[a-z]{2})?$`).test(url.pathname);
}

export function isLicenceUrl(value: string | null | undefined): boolean {
  const url = read(value);
  return !!url && LICENCE_HOSTS.has(url.hostname);
}
