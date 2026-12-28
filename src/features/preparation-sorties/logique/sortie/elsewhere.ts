/**
 * Registre unique des sites utiles à la préparation d'une sortie : il sert le bloc « Ailleurs pour ta sortie »
 * et la page `/fr/outils/sites-de-montagne`. Le mode de chaque site est décrit dans `docs/centralisation-sources.md`.
 * Une position n’entre dans une adresse que si son format a été vu fonctionner sur le site (23 et 24/12/2026),
 * arrondie à 0,01°. Rien n'est demandé à ces sites : un lien.
 */
import { coverageOf } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import { OFFICIAL_BRA } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { inside } from "@/features/meteo-avalanches/avalanches/logique/common";
import { toMercatorBbox, widen } from "@/shared/geo/geo";
import { SKITOUR_OUTINGS_URL } from "@/shared/validation/links";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

type Box = readonly [number, number, number, number];
type Ring = Array<[number, number]>;
type At = { lat: string; lng: string };
export type Need = "weather" | "snow" | "past" | "water" | "stories" | "roads" | "transit" | "rules" | "maps" | "huts";
/** Comment AlpiSafe se sert du site : sa donnée affichée, un équivalent calculé, ou un simple lien. */
export type Mode = "branche" | "recalcule" | "relie";
export const COUNTRIES = ["france", "suisse", "italie", "autriche", "espagne"] as const;
export type Country = (typeof COUNTRIES)[number];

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
/** Esquisses du versant italien des Alpes (et de la péninsule), de l'Autriche et du versant sud des Pyrénées. */
const ITALY: Ring = [
  [6.91, 45.83], [7.02, 45.86], [7.17, 45.87], [7.66, 45.98], [7.87, 45.93], [8.15, 46.2], [8.45, 46.1], [8.85, 45.95], [9.05, 45.83], [9.35, 46.35],
  [10.1, 46.23], [10.45, 46.63], [10.45, 46.85], [11.0, 46.77], [11.5, 47.0], [12.2, 47.08], [12.4, 46.7], [13.7, 46.52], [13.6, 45.6], [18.5, 40.0],
  [15.6, 37.9], [10.0, 43.9], [7.55, 43.75], [7.74, 43.95], [7.74, 44.19], [7.4, 44.2], [7.0, 44.4], [7.1, 44.7], [6.95, 45.1], [7.05, 45.1],
  [7.2, 45.25], [7.21, 45.4], [7.15, 45.5], [7.0, 45.69], [6.9, 45.75],
];
const AUSTRIA: Ring = [
  [9.53, 47.5], [9.53, 47.27], [9.6, 46.85], [10.45, 46.85], [11.0, 46.77], [11.5, 47.0], [12.2, 47.08], [12.4, 46.7], [13.7, 46.52], [14.6, 46.4],
  [16.0, 46.65], [16.5, 47.0], [17.1, 48.0], [16.9, 48.7], [15.0, 49.0], [13.8, 48.8], [13.0, 48.3], [12.8, 47.7], [11.2, 47.4], [10.45, 47.55],
  [10.1, 47.3], [9.75, 47.55],
];
const SPAIN_PYRENEES: Ring = [
  [-1.8, 43.1], [-0.75, 42.76], [-0.35, 42.76], [-0.08, 42.67], [0.15, 42.66], [0.7, 42.67], [1.42, 42.59], [1.7, 42.55], [1.94, 42.4], [2.7, 42.31],
  [3.2, 42.4], [3.3, 40.5], [-2.0, 40.5],
];

const EVERYWHERE = [...COUNTRIES];
/**
 * Où un site sert : le libellé affiché, les pays sous lesquels la page le range et, pour une zone plus petite
 * qu'un pays, la boîte à chercher dans la zone `within`.
 */
const ZONES = {
  france: { label: "France", countries: ["france"] },
  "bra-france": { label: "Massifs français à bulletin d’avalanche", countries: ["france"] },
  inrae: { label: "Alpes et Pyrénées françaises", countries: ["france"] },
  suisse: { label: "Suisse", countries: ["suisse"] },
  italie: { label: "Italie", countries: ["italie"] },
  autriche: { label: "Autriche", countries: ["autriche"] },
  espagne: { label: "Espagne (versant sud des Pyrénées) et Andorre", countries: ["espagne"] },
  "mont-blanc": { label: "Massif du Mont-Blanc", countries: ["france", "suisse", "italie"] },
  pyrenees: { label: "Pyrénées, deux versants", countries: ["france", "espagne"] },
  savoie: { label: "Savoie", countries: ["france"], within: "france", box: [5.62, 45.05, 7.18, 45.94] },
  "haute-savoie": { label: "Haute-Savoie", countries: ["france"], within: "france", box: [5.8, 45.68, 7.05, 46.42] },
  isere: { label: "Isère", countries: ["france"], within: "france", box: [4.74, 44.7, 6.36, 45.89] },
  "hautes-alpes": { label: "Hautes-Alpes", countries: ["france"], within: "france", box: [5.41, 44.18, 7.08, 45.13] },
  "alpes-hp": { label: "Alpes-de-Haute-Provence", countries: ["france"], within: "france", box: [5.5, 43.66, 6.97, 44.66] },
  "alpes-maritimes": { label: "Alpes-Maritimes", countries: ["france"], within: "france", box: [6.63, 43.48, 7.72, 44.36] },
  "pyrenees-atlantiques": { label: "Pyrénées-Atlantiques", countries: ["france"], within: "france", box: [-1.8, 42.78, 0.03, 43.6] },
  "hautes-pyrenees": { label: "Hautes-Pyrénées", countries: ["france"], within: "france", box: [-0.33, 42.67, 0.65, 43.62] },
  "haute-garonne": { label: "Haute-Garonne", countries: ["france"], within: "france", box: [0.44, 42.69, 2.05, 43.92] },
  ariege: { label: "Ariège", countries: ["france"], within: "france", box: [0.82, 42.57, 2.18, 43.32] },
  "pyrenees-orientales": { label: "Pyrénées-Orientales", countries: ["france"], within: "france", box: [1.72, 42.33, 3.18, 42.92] },
  "region-sud": { label: "Région Sud", countries: ["france"], within: "france", box: [4.23, 43.0, 7.72, 45.13] },
  occitanie: { label: "Occitanie", countries: ["france"], within: "france", box: [-0.33, 42.33, 4.85, 45.05] },
  vanoise: { label: "Vanoise", countries: ["france"], within: "france", box: [6.5, 45.2, 7.25, 45.7] },
  ecrins: { label: "Écrins", countries: ["france"], within: "france", box: [5.9, 44.5, 6.65, 45.15] },
  mercantour: { label: "Mercantour", countries: ["france"], within: "france", box: [6.5, 43.85, 7.75, 44.45] },
  "parc-pyrenees": { label: "Parc national des Pyrénées", countries: ["france"], within: "france", box: [-0.7, 42.65, 0.25, 43.1] },
  "val-aoste": { label: "Vallée d’Aoste", countries: ["italie"], within: "italie", box: [6.8, 45.47, 7.95, 45.99] },
  piemont: { label: "Piémont", countries: ["italie"], within: "italie", box: [6.6, 44.05, 8.5, 46.0] },
  lombardie: { label: "Lombardie", countries: ["italie"], within: "italie", box: [8.5, 45.2, 10.8, 46.65] },
  venetie: { label: "Vénétie", countries: ["italie"], within: "italie", box: [10.6, 45.2, 13.1, 46.7] },
  "sud-tyrol": { label: "Haut-Adige", countries: ["italie"], within: "italie", box: [10.4, 46.2, 12.5, 47.1] },
  trentin: { label: "Trentin", countries: ["italie"], within: "italie", box: [10.45, 45.65, 11.95, 46.5] },
  tyrol: { label: "Tyrol", countries: ["autriche"], within: "autriche", box: [10.1, 46.75, 12.95, 47.75] },
  aragon: { label: "Aragon", countries: ["espagne"], within: "espagne", box: [-2.2, 40.5, 0.8, 42.95] },
  catalogne: { label: "Catalogne et Val d’Aran", countries: ["espagne"], within: "espagne", box: [0.7, 40.5, 3.35, 42.9] },
  andorre: { label: "Andorre", countries: ["espagne"], within: "espagne", box: [1.4, 42.43, 1.8, 42.66] },
} satisfies Record<string, { label: string; countries: Country[]; within?: string; box?: Box }>;

type Zone = keyof typeof ZONES;
type Site = { need: Need; mode: Mode; url: string; at?: (at: At) => string; zone?: Zone | Zone[] };

const C2C_RADIUS_M = 10_000;

/** Sorties camptocamp autour du point, les plus récentes d'abord : adresse vue fonctionner le 24/12/2026. */
function c2cOutings({ lat, lng }: At): string {
  const [x, y] = [Number(lng), Number(lat)];
  return `https://www.camptocamp.org/outings?bbox=${toMercatorBbox(widen([x, y, x, y], C2C_RADIUS_M)).map(Math.round).join(",")}`;
}

const SITES = {
  meteoblue: { need: "weather", mode: "recalcule", url: "https://www.meteoblue.com/", at: ({ lat, lng }) => `https://www.meteoblue.com/fr/meteo/semaine/${lat}N${lng}E` },
  windy: { need: "weather", mode: "branche", url: "https://www.windy.com/", at: ({ lat, lng }) => `https://www.windy.com/?${lat},${lng},10` },
  meteofranceMontagne: { need: "weather", mode: "relie", url: "https://meteofrance.com/meteo-montagne", zone: "france" },
  meteociel: { need: "weather", mode: "recalcule", url: "https://www.meteociel.fr/" },
  meteosuisse: { need: "weather", mode: "branche", url: "https://www.meteosuisse.admin.ch/", zone: "suisse" },
  meteoChamonix: { need: "weather", mode: "relie", url: "https://meteo-chamonix.org/", zone: "mont-blanc" },
  chamoniarde: { need: "weather", mode: "relie", url: "https://www.chamoniarde.com/actualites/conditions", zone: "mont-blanc" },
  lightningmaps: { need: "weather", mode: "relie", url: "https://www.lightningmaps.org/" },
  geosphere: { need: "weather", mode: "branche", url: "https://www.geosphere.at/", zone: "autriche" },
  valleDAostaMeteo: { need: "weather", mode: "relie", url: "https://cf.regione.vda.it/", zone: "val-aoste" },
  arpaPiemonte: { need: "weather", mode: "branche", url: "https://www.arpa.piemonte.it/", zone: "piemont" },
  arpaLombardia: { need: "weather", mode: "relie", url: "https://www.arpalombardia.it/", zone: "lombardie" },
  arpaVeneto: { need: "weather", mode: "relie", url: "https://www.arpa.veneto.it/", zone: "venetie" },
  meteoBolzano: { need: "weather", mode: "branche", url: "https://meteo.provincia.bz.it/", zone: "sud-tyrol" },
  meteotrentino: { need: "weather", mode: "branche", url: "https://www.meteotrentino.it/", zone: "trentin" },
  aemetMontana: { need: "weather", mode: "relie", url: "https://www.aemet.es/es/eltiempo/prediccion/montana", zone: "espagne" },
  meteocat: { need: "weather", mode: "relie", url: "https://www.meteo.cat/", zone: "catalogne" },
  meteoAndorra: { need: "weather", mode: "relie", url: "https://www.meteo.ad/", zone: "andorre" },

  meteofrance: { need: "snow", mode: "branche", url: OFFICIAL_BRA, zone: "bra-france" },
  whiterisk: { need: "snow", mode: "branche", url: "https://whiterisk.ch/fr/welcome" },
  eaws: { need: "snow", mode: "relie", url: "https://www.avalanches.org/" },
  whiteriskAvalanches: { need: "snow", mode: "relie", url: "https://whiterisk.ch/fr/conditions/current-avalanches", zone: "suisse" },
  whiteriskSnow: { need: "snow", mode: "branche", url: "https://whiterisk.ch/fr/conditions/snow-maps", zone: "suisse" },
  whiteriskProfiles: { need: "snow", mode: "relie", url: "https://whiterisk.ch/fr/conditions/snow-profiles", zone: "suisse" },
  avalancheReport: { need: "snow", mode: "branche", url: "https://avalanche.report/", zone: ["autriche", "sud-tyrol", "trentin"] },
  aineva: { need: "snow", mode: "branche", url: "https://bollettini.aineva.it/", zone: "italie" },
  icgcBulletin: { need: "snow", mode: "relie", url: "https://bpa.icgc.cat/", zone: "catalogne" },
  lauegi: { need: "snow", mode: "branche", url: "https://www.lauegi.report/", zone: "catalogne" },
  aemetAvalanches: { need: "snow", mode: "relie", url: "https://www.aemet.es/es/eltiempo/prediccion/montana/boletin_peligro_aludes", zone: "espagne" },
  topopyreneesWinter: { need: "snow", mode: "relie", url: "https://www.topopyrenees.com/utiles/carte-hivernale/", zone: "pyrenees" },
  yeti: { need: "snow", mode: "relie", url: "https://www.camptocamp.org/yeti" },
  dataAvalanche: { need: "snow", mode: "relie", url: "https://www.data-avalanche.org/now" },
  synthesis: { need: "snow", mode: "relie", url: "https://www.data-avalanche.org/synthesis/" },
  skitourenguru: { need: "snow", mode: "relie", url: "https://www.skitourenguru.com/" },
  snowmap: { need: "snow", mode: "relie", url: "https://snowmap.fr/" },
  sentineige: { need: "snow", mode: "relie", url: "https://sentineige.fr/" },

  clpa: { need: "past", mode: "relie", url: "https://map.avalanches.fr/?nom=clpa", zone: "inrae" },
  epa: { need: "past", mode: "relie", url: "https://www.avalanches.fr/donnees-publiques-epa/", zone: "inrae" },
  anenaSeason: { need: "past", mode: "relie", url: "https://anena.org/accidents/accidents-avalanche-de-la-saison/", zone: "france" },
  anenaArchives: { need: "past", mode: "relie", url: "https://anena.org/accidents/archives-et-donnees-daccidents-davalanche-en-france/", zone: "france" },

  vigicrues: { need: "water", mode: "relie", url: "https://www.vigicrues.gouv.fr/", zone: "france" },
  iceFall: { need: "water", mode: "relie", url: "https://www.ice-fall.com/", zone: "france" },
  camptocampIce: { need: "water", mode: "relie", url: "https://www.camptocamp.org/routes?act=ice_climbing" },
  rivermap: { need: "water", mode: "relie", url: "https://rivermap.org/map/" },
  hydrodaten: { need: "water", mode: "relie", url: "https://www.hydrodaten.admin.ch/fr", zone: "suisse" },
  gulliver: { need: "water", mode: "relie", url: "https://www.gulliver.it/", zone: "italie" },
  hydroTirol: { need: "water", mode: "relie", url: "https://hydro.tirol.gv.at/", zone: "tyrol" },
  saihEbro: { need: "water", mode: "relie", url: "https://www.saihebro.com/", zone: "espagne" },
  acaCatalunya: { need: "water", mode: "relie", url: "https://aca.gencat.cat/", zone: "catalogne" },

  camptocamp: { need: "stories", mode: "branche", url: "https://www.camptocamp.org/outings", at: c2cOutings },
  skitour: { need: "stories", mode: "relie", url: SKITOUR_OUTINGS_URL },
  altituderando: { need: "stories", mode: "relie", url: "https://www.altituderando.com/" },
  visorando: { need: "stories", mode: "relie", url: "https://www.visorando.com/" },
  topopyrenees: { need: "stories", mode: "relie", url: "https://www.topopyrenees.com/", zone: "pyrenees" },
  whympr: { need: "stories", mode: "relie", url: "https://get.whympr.com/" },
  outdooractive: { need: "stories", mode: "relie", url: "https://www.outdooractive.com/fr/" },
  komoot: { need: "stories", mode: "relie", url: "https://www.komoot.com/fr-fr" },
  openrunner: { need: "stories", mode: "relie", url: "https://www.openrunner.com/" },
  visugpx: { need: "stories", mode: "relie", url: "https://www.visugpx.com/" },
  gipfelbuch: { need: "stories", mode: "relie", url: "https://www.gipfelbuch.ch/", zone: "suisse" },
  alpenvereinaktiv: { need: "stories", mode: "relie", url: "https://www.alpenvereinaktiv.com/", zone: ["suisse", "autriche", "italie"] },
  gulliverStories: { need: "stories", mode: "relie", url: "https://www.gulliver.it/itinerari/", zone: "italie" },
  sentres: { need: "stories", mode: "relie", url: "https://www.sentres.com/", zone: "sud-tyrol" },

  savoieRoute: { need: "roads", mode: "relie", url: "https://savoie-route.fr/", zone: "savoie" },
  inforoute74: { need: "roads", mode: "relie", url: "https://www.inforoute74.fr/", zone: "haute-savoie" },
  itinisere: { need: "roads", mode: "relie", url: "https://itinisere.fr/", zone: "isere" },
  inforoute05: { need: "roads", mode: "relie", url: "https://www.inforoute05.fr/", zone: "hautes-alpes" },
  inforoute04: { need: "roads", mode: "relie", url: "https://www.inforoute04.fr/", zone: "alpes-hp" },
  inforoutes06: { need: "roads", mode: "relie", url: "https://www.inforoutes06.fr/", zone: "alpes-maritimes" },
  inforoute64: { need: "roads", mode: "relie", url: "https://www.le64.fr/inforoute64", zone: "pyrenees-atlantiques" },
  hautesPyreneesRoads: { need: "roads", mode: "relie", url: "https://inforoute.ha-py.fr/", zone: "hautes-pyrenees" },
  inforoute31: { need: "roads", mode: "relie", url: "https://www.inforoute31.fr/", zone: "haute-garonne" },
  inforoute09: { need: "roads", mode: "relie", url: "https://www.inforoute09.fr/", zone: "ariege" },
  inforoute66: { need: "roads", mode: "relie", url: "https://www.inforoute66.fr/", zone: "pyrenees-orientales" },
  bisonFute: { need: "roads", mode: "relie", url: "https://www.bison-fute.gouv.fr/", zone: "france" },
  tcsPasses: { need: "roads", mode: "relie", url: "https://www.tcs.ch/fr/tools/inforoute-situation-trafic/cols-en-suisse.php", zone: "suisse" },
  alpenPaesse: { need: "roads", mode: "relie", url: "https://alpen-paesse.ch/", zone: "suisse" },
  cciss: { need: "roads", mode: "relie", url: "https://www.cciss.it/", zone: "italie" },
  anas: { need: "roads", mode: "relie", url: "https://www.stradeanas.it/", zone: "italie" },
  verkehrBolzano: { need: "roads", mode: "relie", url: "https://verkehr.provinz.bz.it/", zone: "sud-tyrol" },
  asfinag: { need: "roads", mode: "relie", url: "https://www.asfinag.at/", zone: "autriche" },
  oeamtc: { need: "roads", mode: "relie", url: "https://www.oeamtc.at/verkehrsservice/", zone: "autriche" },
  tirolRoads: { need: "roads", mode: "relie", url: "https://www.tirol.gv.at/verkehr/", zone: "tyrol" },
  dgtTraffic: { need: "roads", mode: "relie", url: "https://etraffic.dgt.es/etrafficWEB/", zone: "espagne" },
  mobilitatAndorra: { need: "roads", mode: "relie", url: "https://www.mobilitat.ad/", zone: "andorre" },

  sncfTer: { need: "transit", mode: "relie", url: "https://www.sncf-voyageurs.com/fr/voyagez-avec-nous/en-france/ter/", zone: "france" },
  changerApproche: { need: "transit", mode: "relie", url: "https://www.changerdapproche.org/", zone: "france" },
  altibus: { need: "transit", mode: "relie", url: "https://www.altibus.com/", zone: ["savoie", "haute-savoie"] },
  zou: { need: "transit", mode: "relie", url: "https://zou.maregionsud.fr/", zone: "region-sud" },
  lio: { need: "transit", mode: "relie", url: "https://www.lio-occitanie.fr/", zone: "occitanie" },
  postauto: { need: "transit", mode: "relie", url: "https://www.postauto.ch/fr", zone: "suisse" },
  busAlpin: { need: "transit", mode: "relie", url: "https://busalpin.ch/fr/", zone: "suisse" },
  searchCh: { need: "transit", mode: "relie", url: "https://search.ch/horaire/", zone: "suisse" },
  svap: { need: "transit", mode: "relie", url: "https://www.svap.it/", zone: "val-aoste" },
  aostaTransport: { need: "transit", mode: "relie", url: "https://www.regione.vda.it/trasporti/", zone: "val-aoste" },
  suedtirolmobil: { need: "transit", mode: "relie", url: "https://www.suedtirolmobil.info/", zone: "sud-tyrol" },
  trentinoTrasporti: { need: "transit", mode: "relie", url: "https://www.trentinotrasporti.it/", zone: "trentin" },
  dolomitiBus: { need: "transit", mode: "relie", url: "https://dolomitibus.it/", zone: "venetie" },
  arrivaItalia: { need: "transit", mode: "relie", url: "https://arriva.it/", zone: "italie" },
  oebb: { need: "transit", mode: "relie", url: "https://www.oebb.at/", zone: "autriche" },
  vvt: { need: "transit", mode: "relie", url: "https://www.vvt.at/", zone: "tyrol" },
  renfe: { need: "transit", mode: "relie", url: "https://www.renfe.com/es/es", zone: "espagne" },
  mouTe: { need: "transit", mode: "relie", url: "https://mou-te.gencat.cat/", zone: "catalogne" },

  biodivSports: { need: "rules", mode: "relie", url: "https://biodiv-sports.fr/", zone: "france" },
  onfHunting: { need: "rules", mode: "relie", url: "https://www.onf.fr/chasse/les-calendriers-de-chasse-en-foret-domaniale", zone: "france" },
  ffmeSites: { need: "rules", mode: "relie", url: "https://www.ffme.fr/escalade/site-naturel/les-falaises-et-sites-naturels/sites-naturels-descalade-liste/", zone: "france" },
  vanoiseRules: { need: "rules", mode: "relie", url: "https://vanoise-parcnational.fr/votre-visite/preparer-sa-visite/la-reglementation-dans-le-coeur-du-parc", zone: "vanoise" },
  ecrinsRules: { need: "rules", mode: "relie", url: "https://www.ecrins-parcnational.fr/votre-visite/la-reglementation-dans-le-coeur-du-parc-national", zone: "ecrins" },
  mercantourRules: { need: "rules", mode: "relie", url: "https://mercantour-parcnational.fr/votre-visite/la-reglementation", zone: "mercantour" },
  pyreneesPark: { need: "rules", mode: "relie", url: "https://pyrenees-parcnational.fr/qui-sommes-nous/la-reglementation-du-parc-national-des-pyrenees", zone: "parc-pyrenees" },
  respecter: { need: "rules", mode: "relie", url: "https://www.respecter-cest-proteger.ch/", zone: "suisse" },
  wildruhe: { need: "rules", mode: "branche", url: "https://wildruhezonen.ch/", zone: "suisse" },
  granParadiso: { need: "rules", mode: "relie", url: "https://www.pngp.it/visita-il-parco", zone: ["val-aoste", "piemont"] },
  altoAdigeAlpenverein: { need: "rules", mode: "relie", url: "https://alpenverein.it/", zone: "sud-tyrol" },
  italiaParks: { need: "rules", mode: "relie", url: "https://www.parks.it/", zone: "italie" },
  hoheTauern: { need: "rules", mode: "relie", url: "https://hohetauern.at/de/", zone: "autriche" },
  bergweltTirol: { need: "rules", mode: "relie", url: "https://www.bergwelt-miteinander.at/winter.html", zone: "tyrol" },
  ordesa: { need: "rules", mode: "relie", url: "https://www.miteco.gob.es/es/parques-nacionales-oapn/red-parques-nacionales/parques-nacionales/ordesa.html", zone: "aragon" },
  aiguestortes: { need: "rules", mode: "relie", url: "https://parcsnaturals.gencat.cat/ca/xarxa-de-parcs/aiguestortes/inici/", zone: "catalogne" },
  andorraNature: { need: "rules", mode: "relie", url: "https://www.govern.ad/ca/tematiques/medi-ambient-i-sostenibilitat", zone: "andorre" },

  geoportail: { need: "maps", mode: "branche", url: "https://cartes.gouv.fr/explorer-les-cartes/", at: ({ lat, lng }) => `https://cartes.gouv.fr/explorer-les-cartes/?c=${lng},${lat}&z=13`, zone: "france" },
  iphigenie: { need: "maps", mode: "relie", url: "https://www.iphigen.ie/" },
  openTopoMap: { need: "maps", mode: "relie", url: "https://www.opentopomap.org/" },
  swisstopo: { need: "maps", mode: "branche", url: "https://map.geo.admin.ch/", at: ({ lat, lng }) => `https://map.geo.admin.ch/#/map?lang=fr&swisssearch=${lng},${lat}`, zone: "suisse" },
  geoportaleVda: { need: "maps", mode: "relie", url: "https://geoportale.regione.vda.it/", zone: "val-aoste" },
  basemapAt: { need: "maps", mode: "relie", url: "https://basemap.at/", zone: "autriche" },
  iberpix: { need: "maps", mode: "relie", url: "https://www.ign.es/iberpix", zone: "espagne" },

  refuges: { need: "huts", mode: "branche", url: "https://www.refuges.info/", at: ({ lat, lng }) => `https://www.refuges.info/nav#map=12/${lng}/${lat}` },
  topopyreneesHuts: { need: "huts", mode: "relie", url: "https://www.topopyrenees.com/utiles/cartographie-topopyrenees/carte-des-bivouacs/", zone: "pyrenees" },
  pyreneesRefuges: { need: "huts", mode: "relie", url: "https://www.pyrenees-refuges.com/", zone: "pyrenees" },
  ffcamHuts: { need: "huts", mode: "relie", url: "https://centrale.ffcam.fr/index.php", zone: "france" },
  cas: { need: "huts", mode: "relie", url: "https://www.sac-cas.ch/fr/cabanes-et-courses/portail-des-courses-du-cas/", zone: "suisse" },
  hutReservation: { need: "huts", mode: "relie", url: "https://www.hut-reservation.org/", zone: ["suisse", "autriche", "italie"] },
  rifugiVda: { need: "huts", mode: "relie", url: "https://rifugivda.it/", zone: "val-aoste" },
  rifugiLombardia: { need: "huts", mode: "relie", url: "https://www.rifugi.lombardia.it/", zone: "lombardie" },
  feecRefugis: { need: "huts", mode: "relie", url: "https://www.feec.cat/fem-muntanya/refugis/", zone: "catalogne" },
  alberguesRefugios: { need: "huts", mode: "relie", url: "https://www.alberguesyrefugios.com/", zone: "espagne" },
} satisfies Record<string, Site>;

export type ElsewhereId = keyof typeof SITES;
export type ElsewhereLink = { id: ElsewhereId; url: string; sendsPoint: boolean };
export type ElsewhereGroup = { need: Need; links: ElsewhereLink[] };
export type CatalogSite = { id: ElsewhereId; url: string; mode: Mode; sendsPoint: boolean; zones: string[]; countries: Country[] };

const NEEDS: Need[] = ["weather", "snow", "past", "water", "stories", "roads", "transit", "rules", "maps", "huts"];
const ENTRIES = Object.entries(SITES) as Array<[ElsewhereId, Site]>;

const zoneList = (site: Site): Zone[] => (site.zone ? [site.zone].flat() : []);

/** Les pays sous lesquels la page range le site ; un site sans zone sert partout. */
export function countriesOf(id: ElsewhereId): Country[] {
  const zones = zoneList(SITES[id] as Site);
  return zones.length ? [...new Set(zones.flatMap((zone) => ZONES[zone].countries as Country[]))] : EVERYWHERE;
}

/** Les contours de `coverageOf` et les esquisses ci-dessus choisissent les liens proposés, rien d'autre. */
function zonesOf(point: Point): Set<Zone> {
  const zones = new Set<Zone>();
  const inBox = ([west, south, east, north]: Box) => point.lng >= west && point.lng <= east && point.lat >= south && point.lat <= north;
  const { source } = coverageOf(point);
  if (source === "france") zones.add("france").add("bra-france");
  if (source === "france" && point.lng < CORSICA_WEST) zones.add("inrae");
  if (source === "slf") zones.add("suisse");
  if (source === null && FRANCE_WITHOUT_BRA.some(inBox)) zones.add("france");
  if (source !== "france" && source !== "slf") {
    if (inside(ITALY, point)) zones.add("italie");
    else if (inside(AUSTRIA, point)) zones.add("autriche");
    else if (inside(SPAIN_PYRENEES, point)) zones.add("espagne");
  }
  if (inBox(MONT_BLANC)) zones.add("mont-blanc");
  if (inBox(PYRENEES)) zones.add("pyrenees");
  for (const [zone, area] of Object.entries(ZONES)) {
    if ("box" in area && zones.has(area.within as Zone) && inBox(area.box as Box)) zones.add(zone as Zone);
  }
  return zones;
}

export function elsewhere(point: Point): ElsewhereGroup[] {
  const zones = zonesOf(point);
  const at = { lat: point.lat.toFixed(2), lng: point.lng.toFixed(2) };
  const sites = ENTRIES.filter(([, site]) => !site.zone || zoneList(site).some((zone) => zones.has(zone)));
  return NEEDS.map((need) => ({
    need,
    links: sites
      .filter(([, site]) => site.need === need)
      .map(([id, site]) => (site.at ? { id, url: site.at(at), sendsPoint: true } : { id, url: site.url, sendsPoint: false })),
  })).filter((group) => group.links.length > 0);
}

/** Tout le registre, par besoin, sans point : ce que montre la page des sites. */
export function siteCatalog(): Array<{ need: Need; sites: CatalogSite[] }> {
  return NEEDS.map((need) => ({
    need,
    sites: ENTRIES.filter(([, site]) => site.need === need).map(([id, site]) => ({
      id,
      url: site.url,
      mode: site.mode,
      sendsPoint: Boolean(site.at),
      zones: zoneList(site).map((zone) => ZONES[zone].label),
      countries: countriesOf(id),
    })),
  }));
}
