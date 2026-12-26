/**
 * Liens sortants vers les sites que les pratiquants utilisent et dont AlpiSafe ne reprend pas les données
 * (mode « relier » de `docs/sources-et-licences.md`). Une position n'entre dans une adresse que si son format
 * a été vu fonctionner sur le site (23 et 24/12/2026), arrondie à 0,01°. Rien n'est demandé à ces sites : un lien.
 */
import { coverageOf } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import { OFFICIAL_BRA } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { toMercatorBbox, widen } from "@/shared/geo/geo";
import { SKITOUR_OUTINGS_URL } from "@/shared/validation/links";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

type Zone = "france" | "bra-france" | "inrae" | "pyrenees" | "suisse" | "mont-blanc";
type Box = readonly [number, number, number, number];
type Need = "weather" | "snow" | "past" | "stories" | "maps" | "huts";
type At = { lat: string; lng: string };
type Site = { need: Need; url: string | ((at: At) => string); zone?: Zone };

/** Boîtes grossières [ouest, sud, est, nord], faites pour choisir des liens. */
const MONT_BLANC: Box = [6.7, 45.75, 7.1, 46.05];
const PYRENEES: Box = [-2.0, 42.3, 3.3, 43.4];
/** À l'est de ce méridien, un point couvert par Météo-France est en Corse : l'INRAE n'y suit pas les avalanches (pages lues le 26/12/2026). */
const CORSICA_WEST = 8;
/** Massifs français sans bulletin d'avalanche Météo-France : Vosges, Jura (côté suisse exclu), Massif central. */
const FRANCE_WITHOUT_BRA: Box[] = [
  [6.4, 47.6, 7.5, 48.7],
  [5.3, 45.9, 6.9, 47.6],
  [2.0, 44.6, 3.6, 45.8],
];

const C2C_RADIUS_M = 10_000;

/** Sorties camptocamp autour du point, les plus récentes d'abord : adresse vue fonctionner le 24/12/2026. */
function c2cOutings({ lat, lng }: At): string {
  const [x, y] = [Number(lng), Number(lat)];
  return `https://www.camptocamp.org/outings?bbox=${toMercatorBbox(widen([x, y, x, y], C2C_RADIUS_M)).map(Math.round).join(",")}`;
}

const SITES = {
  meteoblue: { need: "weather", url: ({ lat, lng }) => `https://www.meteoblue.com/fr/meteo/semaine/${lat}N${lng}E` },
  windy: { need: "weather", url: ({ lat, lng }) => `https://www.windy.com/?${lat},${lng},10` },
  meteofranceMontagne: { need: "weather", url: "https://meteofrance.com/meteo-montagne", zone: "france" },
  meteociel: { need: "weather", url: "https://www.meteociel.fr/" },
  meteosuisse: { need: "weather", url: "https://www.meteosuisse.admin.ch/", zone: "suisse" },
  meteoChamonix: { need: "weather", url: "https://meteo-chamonix.org/", zone: "mont-blanc" },
  chamoniarde: { need: "weather", url: "https://www.chamoniarde.com/actualites/conditions", zone: "mont-blanc" },
  meteofrance: { need: "snow", url: OFFICIAL_BRA, zone: "bra-france" },
  whiterisk: { need: "snow", url: "https://whiterisk.ch/fr/welcome" },
  whiteriskAvalanches: { need: "snow", url: "https://whiterisk.ch/fr/conditions/current-avalanches", zone: "suisse" },
  whiteriskSnow: { need: "snow", url: "https://whiterisk.ch/fr/conditions/snow-maps", zone: "suisse" },
  whiteriskProfiles: { need: "snow", url: "https://whiterisk.ch/fr/conditions/snow-profiles", zone: "suisse" },
  topopyreneesWinter: { need: "snow", url: "https://www.topopyrenees.com/utiles/carte-hivernale/", zone: "pyrenees" },
  yeti: { need: "snow", url: "https://www.camptocamp.org/yeti" },
  dataAvalanche: { need: "snow", url: "https://www.data-avalanche.org/now" },
  synthesis: { need: "snow", url: "https://www.data-avalanche.org/synthesis/" },
  skitourenguru: { need: "snow", url: "https://www.skitourenguru.com/" },
  snowmap: { need: "snow", url: "https://snowmap.fr/" },
  sentineige: { need: "snow", url: "https://sentineige.fr/" },
  clpa: { need: "past", url: "https://map.avalanches.fr/?nom=clpa", zone: "inrae" },
  epa: { need: "past", url: "https://www.avalanches.fr/donnees-publiques-epa/", zone: "inrae" },
  anenaSeason: { need: "past", url: "https://anena.org/accidents/accidents-avalanche-de-la-saison/", zone: "france" },
  anenaArchives: { need: "past", url: "https://anena.org/accidents/archives-et-donnees-daccidents-davalanche-en-france/", zone: "france" },
  camptocamp: { need: "stories", url: c2cOutings },
  skitour: { need: "stories", url: SKITOUR_OUTINGS_URL },
  altituderando: { need: "stories", url: "https://www.altituderando.com/" },
  visorando: { need: "stories", url: "https://www.visorando.com/" },
  topopyrenees: { need: "stories", url: "https://www.topopyrenees.com/", zone: "pyrenees" },
  whympr: { need: "stories", url: "https://get.whympr.com/" },
  outdooractive: { need: "stories", url: "https://www.outdooractive.com/fr/" },
  komoot: { need: "stories", url: "https://www.komoot.com/fr-fr" },
  openrunner: { need: "stories", url: "https://www.openrunner.com/" },
  visugpx: { need: "stories", url: "https://www.visugpx.com/" },
  geoportail: { need: "maps", url: ({ lat, lng }) => `https://cartes.gouv.fr/explorer-les-cartes/?c=${lng},${lat}&z=13`, zone: "france" },
  iphigenie: { need: "maps", url: "https://www.iphigen.ie/" },
  swisstopo: { need: "maps", url: ({ lat, lng }) => `https://map.geo.admin.ch/#/map?lang=fr&swisssearch=${lng},${lat}`, zone: "suisse" },
  refuges: { need: "huts", url: ({ lat, lng }) => `https://www.refuges.info/nav#map=12/${lng}/${lat}` },
  topopyreneesHuts: { need: "huts", url: "https://www.topopyrenees.com/utiles/cartographie-topopyrenees/carte-des-bivouacs/", zone: "pyrenees" },
  cas: { need: "huts", url: "https://www.sac-cas.ch/fr/cabanes-et-courses/portail-des-courses-du-cas/", zone: "suisse" },
} satisfies Record<string, Site>;

export type ElsewhereId = keyof typeof SITES;
export type ElsewhereLink = { id: ElsewhereId; url: string; sendsPoint: boolean };
export type ElsewhereGroup = { need: Need; links: ElsewhereLink[] };

const NEEDS: Need[] = ["weather", "snow", "past", "stories", "maps", "huts"];

/** Les contours de `coverageOf` sont des esquisses : ils choisissent les liens proposés, rien d'autre. */
function zonesOf(point: Point): Set<Zone> {
  const zones = new Set<Zone>();
  const inBox = ([west, south, east, north]: Box) => point.lng >= west && point.lng <= east && point.lat >= south && point.lat <= north;
  const { source } = coverageOf(point);
  if (source === "france") zones.add("france").add("bra-france");
  if (source === "france" && point.lng < CORSICA_WEST) zones.add("inrae");
  if (source === "slf") zones.add("suisse");
  if (source === null && FRANCE_WITHOUT_BRA.some(inBox)) zones.add("france");
  if (inBox(MONT_BLANC)) zones.add("mont-blanc");
  if (inBox(PYRENEES)) zones.add("pyrenees");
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
