/**
 * Registre unique des sites utiles à la préparation d'une sortie : il sert le bloc « Ailleurs pour ta sortie »
 * et la page `/fr/outils/sites-de-montagne`. Le mode de chaque site est décrit dans `docs/centralisation-sources.md`.
 * Une position n’entre dans une adresse que si son format a été vu fonctionner sur le site (23 et 24/12/2026),
 * arrondie à 0,01°. Rien n'est demandé à ces sites : un lien.
 */
import { coverageOf } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import { OFFICIAL_BRA } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { toMercatorBbox, widen } from "@/shared/geo/geo";
import { SKITOUR_OUTINGS_URL } from "@/shared/validation/links";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

type Box = readonly [number, number, number, number];
type At = { lat: string; lng: string };
export type Need = "weather" | "snow" | "past" | "water" | "stories" | "roads" | "transit" | "rules" | "maps" | "huts";
/** Comment AlpiSafe se sert du site : sa donnée affichée, un équivalent calculé, ou un simple lien. */
export type Mode = "branche" | "recalcule" | "relie";
export const COUNTRIES = ["france", "suisse", "italie", "autriche", "espagne"] as const;
export type Country = (typeof COUNTRIES)[number];

/** Boîtes grossières [ouest, sud, est, nord] pour les massifs et les parcs, qui ne sont pas des unités administratives. */
const MONT_BLANC: Box = [6.7, 45.75, 7.1, 46.05];
const PYRENEES: Box = [-2.0, 42.3, 3.3, 43.4];
const FRENCH_ALPS: Box = [5.35, 44.0, 7.75, 46.45];
const VAL_D_ARAN: Box = [0.66, 42.62, 1.02, 42.86];
/** À l'est de ce méridien, un point français est en Corse : l'INRAE n'y suit pas les avalanches (pages lues le 26/12/2026). */
const CORSICA_WEST = 8;

const EVERYWHERE = [...COUNTRIES];
type ZoneInfo = { label: string; countries: Country[] };
/** Où un site sert : le libellé affiché et les pays sous lesquels la page le range. */
const ZONES = {
  france: { label: "France", countries: ["france"] },
  "bra-france": { label: "Massifs français à bulletin d’avalanche", countries: ["france"] },
  inrae: { label: "Alpes et Pyrénées françaises", countries: ["france"] },
  "alpes-fr": { label: "Alpes françaises", countries: ["france"] },
  suisse: { label: "Suisse", countries: ["suisse"] },
  italie: { label: "Italie", countries: ["italie"] },
  autriche: { label: "Autriche", countries: ["autriche"] },
  espagne: { label: "Espagne (Pyrénées et Pays basque)", countries: ["espagne"] },
  "mont-blanc": { label: "Massif du Mont-Blanc", countries: ["france", "suisse", "italie"] },
  pyrenees: { label: "Pyrénées, deux versants", countries: ["france", "espagne"] },
  savoie: { label: "Savoie", countries: ["france"] },
  "haute-savoie": { label: "Haute-Savoie", countries: ["france"] },
  isere: { label: "Isère", countries: ["france"] },
  "hautes-alpes": { label: "Hautes-Alpes", countries: ["france"] },
  "alpes-hp": { label: "Alpes-de-Haute-Provence", countries: ["france"] },
  "alpes-maritimes": { label: "Alpes-Maritimes", countries: ["france"] },
  "pyrenees-atlantiques": { label: "Pyrénées-Atlantiques", countries: ["france"] },
  "hautes-pyrenees": { label: "Hautes-Pyrénées", countries: ["france"] },
  "haute-garonne": { label: "Haute-Garonne", countries: ["france"] },
  ariege: { label: "Ariège", countries: ["france"] },
  "pyrenees-orientales": { label: "Pyrénées-Orientales", countries: ["france"] },
  "region-sud": { label: "Région Sud", countries: ["france"] },
  occitanie: { label: "Occitanie", countries: ["france"] },
  vanoise: { label: "Vanoise", countries: ["france"] },
  ecrins: { label: "Écrins", countries: ["france"] },
  mercantour: { label: "Mercantour", countries: ["france"] },
  "parc-pyrenees": { label: "Parc national des Pyrénées", countries: ["france"] },
  "val-aoste": { label: "Vallée d’Aoste", countries: ["italie"] },
  piemont: { label: "Piémont", countries: ["italie"] },
  lombardie: { label: "Lombardie", countries: ["italie"] },
  venetie: { label: "Vénétie", countries: ["italie"] },
  "sud-tyrol": { label: "Haut-Adige", countries: ["italie"] },
  trentin: { label: "Trentin", countries: ["italie"] },
  tyrol: { label: "Tyrol", countries: ["autriche"] },
  vorarlberg: { label: "Vorarlberg", countries: ["autriche"] },
  salzbourg: { label: "Land de Salzbourg", countries: ["autriche"] },
  "haute-autriche": { label: "Haute-Autriche", countries: ["autriche"] },
  styrie: { label: "Styrie", countries: ["autriche"] },
  "basse-autriche": { label: "Basse-Autriche", countries: ["autriche"] },
  carinthie: { label: "Carinthie", countries: ["autriche"] },
  navarre: { label: "Navarre", countries: ["espagne"] },
  aragon: { label: "Aragon", countries: ["espagne"] },
  catalogne: { label: "Catalogne", countries: ["espagne"] },
  aran: { label: "Val d’Aran", countries: ["espagne"] },
  andorre: { label: "Andorre", countries: ["espagne"] },
} satisfies Record<string, ZoneInfo>;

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
  vigilance: { need: "weather", mode: "relie", url: "https://vigilance.meteofrance.fr/", zone: "france" },
  meteociel: { need: "weather", mode: "recalcule", url: "https://www.meteociel.fr/" },
  meteosuisse: { need: "weather", mode: "branche", url: "https://www.meteosuisse.admin.ch/", zone: "suisse" },
  meteoChamonix: { need: "weather", mode: "relie", url: "https://meteo-chamonix.org/", zone: "alpes-fr" },
  chamoniarde: { need: "weather", mode: "relie", url: "https://www.chamoniarde.com/montagne/fil-info", zone: "mont-blanc" },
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
  whiterisk: { need: "snow", mode: "branche", url: "https://whiterisk.ch/fr/welcome", zone: "suisse" },
  eaws: { need: "snow", mode: "branche", url: "https://www.avalanches.org/" },
  whiteriskAvalanches: { need: "snow", mode: "relie", url: "https://whiterisk.ch/fr/conditions/current-avalanches", zone: "suisse" },
  whiteriskSnow: { need: "snow", mode: "branche", url: "https://whiterisk.ch/fr/conditions/snow-maps", zone: "suisse" },
  whiteriskProfiles: { need: "snow", mode: "relie", url: "https://whiterisk.ch/fr/conditions/snow-profiles", zone: "suisse" },
  avalancheReport: { need: "snow", mode: "branche", url: "https://avalanche.report/", zone: ["tyrol", "sud-tyrol", "trentin"] },
  aineva: { need: "snow", mode: "branche", url: "https://bollettini.aineva.it/", zone: "italie" },
  meteomont: { need: "snow", mode: "relie", url: "https://meteomont.carabinieri.it/", zone: "italie" },
  lwdSalzburg: { need: "snow", mode: "relie", url: "https://lawine.salzburg.at/", zone: "salzbourg" },
  lwdVorarlberg: { need: "snow", mode: "relie", url: "https://www.vorarlberg.at/lawine", zone: "vorarlberg" },
  lwdSteiermark: { need: "snow", mode: "relie", url: "https://lawine-steiermark.at/", zone: "styrie" },
  lwdKaernten: { need: "snow", mode: "relie", url: "https://lawinenwarndienst.ktn.gv.at/", zone: "carinthie" },
  lwdOberoesterreich: { need: "snow", mode: "relie", url: "https://oberoesterreich.avalanche-warnings.eu/", zone: "haute-autriche" },
  lwdNiederoesterreich: { need: "snow", mode: "relie", url: "https://www.noe.gv.at/noe/Katastrophenschutz/Lawinenwarndienst.html", zone: "basse-autriche" },
  meteoAndorraSnow: { need: "snow", mode: "relie", url: "https://www.meteo.ad/estatneu", zone: "andorre" },
  icgcBulletin: { need: "snow", mode: "relie", url: "https://bpa.icgc.cat/", zone: "catalogne" },
  lauegi: { need: "snow", mode: "branche", url: "https://www.lauegi.report/", zone: "aran" },
  aemetAvalanches: { need: "snow", mode: "relie", url: "https://www.aemet.es/es/eltiempo/prediccion/montana/boletin_peligro_aludes", zone: ["aragon", "navarre"] },
  topopyreneesWinter: { need: "snow", mode: "relie", url: "https://www.topopyrenees.com/utiles/carte-hivernale/", zone: "pyrenees" },
  yeti: { need: "snow", mode: "relie", url: "https://www.camptocamp.org/yeti" },
  dataAvalanche: { need: "snow", mode: "relie", url: "https://www.data-avalanche.org/now" },
  synthesis: { need: "snow", mode: "relie", url: "https://www.data-avalanche.org/synthesis/", zone: ["alpes-fr", "suisse", "italie", "autriche"] },
  skitourenguru: { need: "snow", mode: "relie", url: "https://www.skitourenguru.com/" },
  snowmap: { need: "snow", mode: "relie", url: "https://snowmap.fr/" },
  sentineige: { need: "snow", mode: "relie", url: "https://sentineige.fr/" },

  clpa: { need: "past", mode: "relie", url: "https://map.avalanches.fr/?nom=clpa", zone: "inrae" },
  epa: { need: "past", mode: "relie", url: "https://www.avalanches.fr/donnees-publiques-epa/", zone: "inrae" },
  anenaSeason: { need: "past", mode: "relie", url: "https://anena.org/accidents/accidents-avalanche-de-la-saison/", zone: "france" },
  anenaArchives: { need: "past", mode: "relie", url: "https://anena.org/accidents/archives-et-donnees-daccidents-davalanche-en-france/", zone: "france" },

  vigicrues: { need: "water", mode: "relie", url: "https://www.vigicrues.gouv.fr/", zone: "france" },
  iceFall: { need: "water", mode: "relie", url: "https://conditions.ice-fall.com/", zone: "france" },
  camptocampIce: { need: "water", mode: "relie", url: "https://www.camptocamp.org/routes?act=ice_climbing" },
  rivermap: { need: "water", mode: "relie", url: "https://rivermap.org/map/" },
  hydrodaten: { need: "water", mode: "relie", url: "https://www.hydrodaten.admin.ch/fr", zone: "suisse" },
  gulliver: { need: "water", mode: "relie", url: "https://www.gulliver.it/", zone: "italie" },
  hydroTirol: { need: "water", mode: "relie", url: "https://hydro.tirol.gv.at/", zone: "tyrol" },
  saihEbro: { need: "water", mode: "relie", url: "https://www.saihebro.com/", zone: ["navarre", "aragon", "catalogne"] },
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

/** Ce que disent d'un point le contour des massifs du bulletin français et les limites administratives (`zonesAt`). */
export type Contour = { massif: boolean; areas: string[] };

/** Les pays, au sens des sites : l'Andorre a les siens. */
const STATES = ["france", "suisse", "italie", "autriche", "espagne", "andorre"];

/** Le point est à la limite de deux ou trois pays : les sites de chacun sont proposés. */
export function nearBorder(contour: Contour | null): boolean {
  return (contour?.areas.filter((area) => STATES.includes(area)).length ?? 0) > 1;
}

const inBox = ([west, south, east, north]: Box, { lng, lat }: Point) => lng >= west && lng <= east && lat >= south && lat <= north;

/** Sans contours (`null`), aucune zone : seuls les sites valables partout restent. */
function zonesOf(point: Point, contour: Contour | null): Set<string> {
  const zones = new Set<string>(contour?.areas);
  if (!contour || zones.size === 0) return zones;
  if (zones.has("france")) {
    if (contour.massif || coverageOf(point).source === "france") zones.add("bra-france");
    if (inBox(FRENCH_ALPS, point)) zones.add("alpes-fr");
    if (point.lng < CORSICA_WEST && (inBox(FRENCH_ALPS, point) || inBox(PYRENEES, point))) zones.add("inrae");
    if (inBox([6.5, 45.2, 7.25, 45.7], point)) zones.add("vanoise");
    if (inBox([5.9, 44.5, 6.65, 45.05], point)) zones.add("ecrins");
    if (inBox([6.5, 43.85, 7.75, 44.45], point)) zones.add("mercantour");
    if (inBox([-0.7, 42.65, 0.25, 43.1], point)) zones.add("parc-pyrenees");
  }
  if (zones.has("espagne") && inBox(VAL_D_ARAN, point)) zones.add("aran");
  if (inBox(MONT_BLANC, point)) zones.add("mont-blanc");
  if (inBox(PYRENEES, point)) zones.add("pyrenees");
  return zones;
}

export function elsewhere(point: Point, contour: Contour | null): ElsewhereGroup[] {
  const zones = zonesOf(point, contour);
  const at = { lat: point.lat.toFixed(2), lng: point.lng.toFixed(2) };
  const sites = ENTRIES.filter(([, site]) => !site.zone || zoneList(site).some((zone) => zones.has(zone)));
  return NEEDS.map((need) => ({
    need,
    links: sites
      .filter(([, site]) => site.need === need)
      .map(([id, site]) => (site.at ? { id, url: site.at(at), sendsPoint: true } : { id, url: site.url, sendsPoint: false })),
  })).filter((group) => group.links.length > 0);
}

/** Les besoins pour lesquels le registre n'a aucun site à ce point. */
export function missingNeeds(groups: ElsewhereGroup[]): Need[] {
  return NEEDS.filter((need) => !groups.some((group) => group.need === need));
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
