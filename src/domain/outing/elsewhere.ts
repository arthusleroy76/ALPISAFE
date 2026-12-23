/**
 * Liens sortants vers les sites que les pratiquants utilisent et dont AlpiSafe ne reprend pas les données
 * (mode « relier » de `docs/sources-et-licences.md`). Une position n'entre dans une adresse que si son format
 * a été vu fonctionner sur le site (23/12/2026), arrondie à 0,01°. Rien n'est demandé à ces sites : un lien.
 */
import { coverageOf } from "@/domain/avalanche/coverage";
import { OFFICIAL_BRA } from "@/domain/avalanche/bra";
import { SKITOUR_OUTINGS_URL } from "@/domain/routes/links";
import type { Point } from "@/domain/weather/forecast";

type Zone = "france" | "suisse" | "mont-blanc";
type Need = "weather" | "snow" | "stories" | "maps" | "huts";
type At = { lat: string; lng: string };
type Site = { need: Need; url: string | ((at: At) => string); zone?: Zone };

/** Boîte grossière [ouest, sud, est, nord] du massif du Mont-Blanc, versants français, italien et suisse. */
const MONT_BLANC = [6.7, 45.75, 7.1, 46.05] as const;

const SITES = {
  meteoblue: { need: "weather", url: ({ lat, lng }) => `https://www.meteoblue.com/fr/meteo/semaine/${lat}N${lng}E` },
  meteociel: { need: "weather", url: "https://www.meteociel.fr/" },
  meteosuisse: { need: "weather", url: "https://www.meteosuisse.admin.ch/", zone: "suisse" },
  meteoChamonix: { need: "weather", url: "https://meteo-chamonix.org/", zone: "mont-blanc" },
  chamoniarde: { need: "weather", url: "https://www.chamoniarde.com/actualites/conditions", zone: "mont-blanc" },
  meteofrance: { need: "snow", url: OFFICIAL_BRA, zone: "france" },
  whiterisk: { need: "snow", url: "https://whiterisk.ch/fr/welcome" },
  yeti: { need: "snow", url: "https://www.camptocamp.org/yeti" },
  dataAvalanche: { need: "snow", url: "https://www.data-avalanche.org/now" },
  synthesis: { need: "snow", url: "https://www.data-avalanche.org/synthesis/" },
  skitourenguru: { need: "snow", url: "https://www.skitourenguru.com/" },
  snowmap: { need: "snow", url: "https://snowmap.fr/" },
  sentineige: { need: "snow", url: "https://sentineige.fr/" },
  camptocamp: { need: "stories", url: "https://www.camptocamp.org/outings" },
  skitour: { need: "stories", url: SKITOUR_OUTINGS_URL },
  altituderando: { need: "stories", url: "https://www.altituderando.com/" },
  visorando: { need: "stories", url: "https://www.visorando.com/" },
  topopyrenees: { need: "stories", url: "https://www.topopyrenees.com/", zone: "france" },
  whympr: { need: "stories", url: "https://get.whympr.com/" },
  outdooractive: { need: "stories", url: "https://www.outdooractive.com/fr/" },
  komoot: { need: "stories", url: "https://www.komoot.com/fr-fr" },
  openrunner: { need: "stories", url: "https://www.openrunner.com/" },
  visugpx: { need: "stories", url: "https://www.visugpx.com/" },
  geoportail: { need: "maps", url: ({ lat, lng }) => `https://cartes.gouv.fr/explorer-les-cartes/?c=${lng},${lat}&z=13`, zone: "france" },
  swisstopo: { need: "maps", url: ({ lat, lng }) => `https://map.geo.admin.ch/#/map?lang=fr&swisssearch=${lng},${lat}`, zone: "suisse" },
  refuges: { need: "huts", url: ({ lat, lng }) => `https://www.refuges.info/nav#map=12/${lng}/${lat}` },
  cas: { need: "huts", url: "https://www.sac-cas.ch/fr/cabanes-et-courses/portail-des-courses-du-cas/", zone: "suisse" },
} satisfies Record<string, Site>;

export type ElsewhereId = keyof typeof SITES;
export type ElsewhereLink = { id: ElsewhereId; url: string; sendsPoint: boolean };
export type ElsewhereGroup = { need: Need; links: ElsewhereLink[] };

const NEEDS: Need[] = ["weather", "snow", "stories", "maps", "huts"];

/** Les contours de `coverageOf` sont des esquisses : ils choisissent les liens proposés, rien d'autre. */
function zonesOf(point: Point): Set<Zone> {
  const zones = new Set<Zone>();
  const { source } = coverageOf(point);
  if (source === "france") zones.add("france");
  if (source === "slf") zones.add("suisse");
  const [west, south, east, north] = MONT_BLANC;
  if (point.lng >= west && point.lng <= east && point.lat >= south && point.lat <= north) zones.add("mont-blanc");
  return zones;
}

export function elsewhere(point: Point): ElsewhereGroup[] {
  const zones = zonesOf(point);
  const at = { lat: point.lat.toFixed(2), lng: point.lng.toFixed(2) };
  const sites = (Object.entries(SITES) as Array<[ElsewhereId, Site]>).filter(([, site]) => !site.zone || zones.has(site.zone));
  return NEEDS.map((need) => ({
    need,
    links: sites
      .filter(([, site]) => site.need === need)
      .map(([id, { url }]) => (typeof url === "string" ? { id, url, sendsPoint: false } : { id, url: url(at), sendsPoint: true })),
  })).filter((group) => group.links.length > 0);
}
