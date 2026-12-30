/**
 * Adaptateurs des fournisseurs cartographiques. Aucun identifiant secret : tout ce qui arrive ici est public.
 * Conditions, quotas et attributions : `docs/sources-et-licences.md`.
 */
import { openLanguages, type TranslatedLocale } from "../i18n/refuges/switch";

export type Providers = {
  vector: { tilejson: string; glyphs: string };
  terrain: { enabled: boolean; tiles: string; maxzoom: number; tileSize: number; attribution: string };
  ign: { enabled: boolean; tiles: string; maxzoom: number; bounds: [number, number, number, number]; attribution: string };
  /** Pentes de 30° et plus, en transparence par-dessus l'un ou l'autre fond. France seulement. */
  slopes: Providers["ign"];
  ignPhoto: Providers["ign"];
  ignTraces: Providers["ign"];
  ignRelief: Providers["ign"];
  /** WMTS public de swisstopo : fonds et itinéraires, Suisse seulement. */
  swissMap: Providers["ign"];
  swissPhoto: Providers["ign"];
  swissSki: Providers["ign"];
  swissSnowshoe: Providers["ign"];
  /** Prévision météo d'un point : ses coordonnées sont envoyées, seulement à la demande. */
  weather: { enabled: boolean; url: string };
  /** Scénarios (ensemble) d'un point : même éditeur, autre hôte ; ses coordonnées sont envoyées, seulement au clic. */
  ensemble: { enabled: boolean; url: string };
  /** Bulletin d'avalanche suisse (SLF), lu par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  avalanche: { enabled: boolean; url: string };
  /** Mesures de hauteur de neige des stations du SLF, lues par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  snowStations: { enabled: boolean; url: string };
  /** Postes nivo-météo de Météo-France (fichier public), lus par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  nivoFr: { enabled: boolean; url: string };
  /** Stations automatiques de MétéoSuisse (fichiers publics) : le navigateur lit ceux des stations proches, aucune coordonnée ne part. */
  meteoSwiss: { enabled: boolean; url: string };
  /** Stations de mesure du Lawinenwarndienst Tirol (fichier public du Land), lues par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  tyrolStations: { enabled: boolean; url: string };
  /** Stations TAWES de GeoSphere Austria, lues par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  geosphere: { enabled: boolean; url: string };
  /** Stations de la Province de Bolzano, lues par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  bolzano: { enabled: boolean; url: string };
  /** Relevés de neige d'Arpa Piemonte, lus par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  piemonte: { enabled: boolean; url: string };
  /** Stations de Meteotrentino, lues une par une par le serveur d'AlpiSafe, d'après leur code. */
  trentino: { enabled: boolean; url: string };
  /** Hauteur et débit des cours d'eau français (Hub'Eau), lus par le serveur d'AlpiSafe : Hub'Eau ne reçoit qu'un point arrondi à environ 1 km. */
  hubeau: { enabled: boolean; url: string };
  /** Débits suisses (OFEV sur LINDAS), lus par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  hydroCh: { enabled: boolean; url: string };
  /** Cours d'eau autrichiens (pegel_aktuell), lus par le serveur d'AlpiSafe : la source reçoit un rectangle autour d'un point arrondi à environ 1 km. */
  hydroAt: { enabled: boolean; url: string };
  /** Vigilance crues (Vigicrues), fichier national lu par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  vigicrues: { enabled: boolean; url: string };
  /** Vigilances de Météo-France redistribuées par MeteoAlarm, lues par le serveur d'AlpiSafe : aucune position ne lui est envoyée. */
  meteoalarm: { enabled: boolean; url: string };
  /** Bulletin d'avalanche de l'Euregio et de Carinthie, lu par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  euregio: { enabled: boolean; url: string };
  /** Avalanches signalées aux services de l'Euregio et de Carinthie, relayées par le serveur : seule la région lui est envoyée. */
  incidents: { enabled: boolean; url: string };
  /** Bulletins AINEVA (Italie), un fichier par région, lus par le serveur d'AlpiSafe : aucune coordonnée ne leur est envoyée. */
  aineva: { enabled: boolean; url: string };
  /** Bulletin du Val d'Aran (Lauegi), lu de même. */
  aran: { enabled: boolean; url: string };
  /** Refuges et cabanes de refuges.info : le rectangle cherché lui est envoyé, seulement à la demande. */
  refuges: { enabled: boolean; url: string };
  /** Événements routiers de Bison Futé, lus par le serveur d'AlpiSafe : aucune coordonnée ne lui est envoyée. */
  bisonFute: { enabled: boolean; url: string };
  /** Fermetures saisonnières de la BD TOPO : le navigateur envoie un rectangle autour du départ, au clic. */
  ignRoads: { enabled: boolean; url: string };
  /** Annonces routières de la province de Bolzano, lues en entier par le navigateur : aucune coordonnée ne part. */
  bolzanoRoads: { enabled: boolean; url: string };
  /** Départs suisses (transport.opendata.ch), lus par le navigateur au clic : la position d'un arrêt lui est envoyée. */
  departures: { enabled: boolean; url: string };
  /** Itinéraires en ligne. camptocamp est relayé par le serveur d'AlpiSafe : le rectangle cherché lui est envoyé, seulement à la demande. */
  routes: {
    c2c: { enabled: boolean; url: string };
    /** Chemins balisés d'OpenStreetMap (Overpass) : le rectangle cherché lui est envoyé, seulement à la demande. */
    osm: { enabled: boolean; url: string; fallbacks?: string[] };
    /** La Suisse à pied et les fermetures des chemins suisses (geo.admin.ch), lues par le navigateur. */
    ch: { enabled: boolean; url: string };
    /** Sentiers officiels : Chemins des Parcs et Haute-Garonne lus par le serveur, GR 11 de Navarre en fichier du site. */
    paca?: { enabled: boolean; url: string };
    hg?: { enabled: boolean; url: string };
    nav?: { enabled: boolean; url: string };
  };
  /** Zones protégées d'une trace : le rectangle qui l'entoure est envoyé à ces services, seulement à la demande. */
  zones: Record<"ch" | "fr" | "frWfs" | "vorarlberg" | "bolzano" | "spain", { enabled: boolean; url: string }>;
  /** Recherche de lieux : le texte tapé est envoyé au service choisi, seulement à la demande. */
  search: Record<"ign" | "osm", { enabled: boolean; url: string }>;
  /** Couches météo animées du DWD (WMS) : éteintes par défaut, demandées seulement au choix d'une couche. */
  dwdWms: { enabled: boolean; url: string };
  /** Radar des précipitations de RainViewer : éteint par défaut, demandé seulement au choix de la couche. */
  rainviewer: { enabled: boolean; url: string };
  /** Images satellite Meteosat d'EUMETSAT (WMS EUMETView) : éteintes par défaut, demandées seulement au choix de la couche. */
  eumetview: { enabled: boolean; url: string };
  /** Neige vue par satellite (NASA GIBS, WMTS) : éteinte par défaut, demandée seulement au choix de la couche. */
  gibs: { enabled: boolean; url: string };
  /**
   * Comptes d'utilisateur (Supabase Auth). Allumé seulement si le drapeau, l'URL du projet et la clé publique
   * sont tous les trois présents : éteint en ligne tant que l'offre Pro, le DPA et la confidentialité ne sont
   * pas en place (`docs/superpowers/specs/2026-12-17-comptes-design.md`).
   */
  accounts: { enabled: boolean; url: string; publicKey: string };
  /** Onglet et page Refuges & Abris : catalogue en fichiers servis par le site, rien n'est envoyé à un tiers. `languages` : langues ouvertes en plus du français. */
  catalogue: { enabled: boolean; languages: TranslatedLocale[] };
  /**
   * Réseau gardiens de Refuges & Abris : déclarations d'un refuge gardées dans la base. Demande les comptes et le
   * catalogue ; éteint en ligne (`docs/superpowers/specs/2026-12-27-refuges-gardiens-design.md`).
   */
  guardians: { enabled: boolean };
  /**
   * Avis partagés des refuges, gardés dans la base. Demande les comptes et le catalogue ; éteint en ligne tant que
   * la migration `20261230000000_refuges_avis.sql` n'est pas appliquée. Les avis sur l'appareil n'en dépendent pas.
   */
  reviews: { enabled: boolean };
};

const DEFAULT_OPENFREEMAP = "https://tiles.openfreemap.org";
const DEFAULT_TERRAIN = "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp";
const DEFAULT_IGN_SEARCH = "https://data.geopf.fr/geocodage";
const DEFAULT_PHOTON = "https://photon.komoot.io";
/** Offre gratuite, réservée au non commercial : l'offre payante a un autre hôte et une clé, qui exigera un serveur. */
const DEFAULT_OPEN_METEO = "https://api.open-meteo.com";
const DEFAULT_OPEN_METEO_ENSEMBLE = "https://ensemble-api.open-meteo.com";

const service = (value: string) => ({ enabled: value !== "off", url: value.replace(/\/+$/, "") });

/** Liste d'adresses séparées par des virgules : la première, puis les secours. */
const chained = (value: string) => {
  const [first, ...fallbacks] = value.split(",").map((part) => service(part.trim()));
  return { ...first, fallbacks: fallbacks.map((fallback) => fallback.url).filter(Boolean) };
};

/** Adresse d'un WMS lu par le navigateur : https obligatoire, sans « ? » ni « # » (ils casseraient les paramètres ajoutés) ; sinon la couche est coupée. */
const wmsService = (value: string) => {
  const checked = service(value);
  if (!checked.enabled) return checked;
  try {
    const url = new URL(checked.url);
    return url.protocol === "https:" && !value.includes("?") && !value.includes("#") ? checked : { enabled: false, url: "" };
  } catch {
    return { enabled: false, url: "" };
  }
};

/** Service bénévole, contenus sous CC BY-SA 2.0. */
const DEFAULT_REFUGES = "https://www.refuges.info";

const DEFAULT_C2C = "https://api.camptocamp.org";
/**
 * Instances Overpass gratuites, essayées dans cet ordre (conditions lues : `docs/sources-et-licences.md`).
 * overpass-api.de reste en dernier recours : ses conditions excluent un usage commercial important.
 */
const DEFAULT_OVERPASS = "https://ovp.dresel.systems/api/interpreter,https://overpass.private.coffee/api/interpreter,https://overpass-api.de/api/interpreter";

const DEFAULT_SWISS_ZONES = "https://api3.geo.admin.ch/rest/services";
const DEFAULT_APICARTO = "https://apicarto.ign.fr/api";
const DEFAULT_FR_ZONES_WFS = "https://data.geopf.fr/wfs/ows";
/** Lu par le serveur seulement : le service n'envoie pas d'en-tête CORS. */
const DEFAULT_VORARLBERG_ZONES = "https://vogis.cnv.at/geoserver/ows";
const DEFAULT_BOLZANO_ZONES = "https://geoservices1.civis.bz.it/geoserver/p_bz-TerritorialPlans/ows";

const DEFAULT_TRANSPORT_CH = "https://transport.opendata.ch/v1";

const DEFAULT_BISON_FUTE = "https://tipi.bison-fute.gouv.fr/bison-fute-ouvert/publicationsDIR/Evenementiel-DIR/grt/RRN/content.xml";
const DEFAULT_IGN_WFS = "https://data.geopf.fr/wfs/ows";
/** Fichier préparé par `scripts/espaces-espagne.mjs`, servi par AlpiSafe. */
const DEFAULT_SPAIN_ZONES = "/zones/pyrenees-espagne.json";
const DEFAULT_BOLZANO_ROADS = "https://tourism.api.opendatahub.com/v1/Announcement";

const DEFAULT_SLF_BULLETIN = "https://aws.slf.ch/api/bulletin/caaml/v5/fr/geojson";
const DEFAULT_SLF_SNOW = "https://measurement-api.slf.ch/public/api/imis";
const DEFAULT_MF_NIVO = "https://meteofrance.s3.sbg.io.cloud.ovh.net/data/OBS/NIVOSE";
const DEFAULT_METEOSWISS_SMN = "https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn";
const DEFAULT_TYROL_STATIONS = "https://wiski.tirol.gv.at/lawine/produkte/ogd.geojson";
const DEFAULT_GEOSPHERE = "https://dataset.api.hub.geosphere.at/v1/station";
const DEFAULT_BOLZANO_METEO = "https://geoservices.buergernetz.bz.it/services/meteo/v1";
const DEFAULT_PIEMONTE_METEO = "https://utility.arpa.piemonte.it/api_realtime";
const DEFAULT_METEOTRENTINO = "https://dati.meteotrentino.it/service.asmx";
const DEFAULT_HUBEAU = "https://hubeau.eaufrance.fr/api/v2/hydrometrie";
const DEFAULT_LINDAS = "https://lindas.admin.ch/query";
const DEFAULT_PEGEL_AT = "https://gis.lfrz.gv.at/api/geodata/i000501/ogc/features/v1";
const DEFAULT_VIGICRUES = "https://www.vigicrues.gouv.fr/services/InfoVigiCru.geojson";
const DEFAULT_METEOALARM = "https://feeds.meteoalarm.org";
const DEFAULT_EUREGIO_BULLETIN = "https://static.avalanche.report/bulletins/latest/EUREGIO_fr_CAAMLv6.json";

const DEFAULT_AINEVA_BULLETIN = "https://bollettini.aineva.it/albina_files/latest";
const DEFAULT_INCIDENTS = "https://avalanche.report/api/incidents";
const DEFAULT_ARAN_BULLETIN = "https://static.lauegi.report/albina_files/latest/ES-CT-L_fr_CAAMLv6.json";

const DEFAULT_DWD_WMS = "https://maps.dwd.de/geoserver/dwd/wms";
const DEFAULT_EUMETVIEW = "https://view.eumetsat.int/geoserver/wms";
const DEFAULT_RAINVIEWER = "https://api.rainviewer.com/public/weather-maps.json";
const DEFAULT_GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";

/** WMTS public de la Géoplateforme, sans clé. Le SCAN 25 (clé et licence) n'est pas branché. */
const ignTiles = (layer: string, format = "image/png") =>
  `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}` +
  `&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=${format}`;
/** Emprise de la France métropolitaine : au-delà, aucune image n'est demandée. */
const FRANCE_BOUNDS: [number, number, number, number] = [-5.6, 41.2, 9.8, 51.2];
const IGN_LINK = (text: string) => `<a href="https://www.ign.fr" target="_blank" rel="noopener">${text}</a>`;

/** Noms de couches lus dans le GetCapabilities de wmts.geo.admin.ch le 25/12/2026. */
const swissTiles = (layer: string, format: "jpeg" | "png") => `https://wmts.geo.admin.ch/1.0.0/${layer}/default/current/3857/{z}/{x}/{y}.${format}`;
/** La Suisse et ses abords : au-delà, aucune image n'est demandée. */
const SWISS_BOUNDS: [number, number, number, number] = [5.9, 45.7, 10.6, 47.9];
const SWISSTOPO_LINK = `<a href="https://www.swisstopo.admin.ch" target="_blank" rel="noopener">© swisstopo</a>`;

export function createProviders(env: Record<string, string | undefined>): Providers {
  const openFreeMap = (env.NEXT_PUBLIC_OPENFREEMAP_URL || DEFAULT_OPENFREEMAP).replace(/\/+$/, "");
  const terrain = env.NEXT_PUBLIC_TERRAIN_TILES || DEFAULT_TERRAIN;
  return {
    vector: { tilejson: `${openFreeMap}/planet`, glyphs: `${openFreeMap}/fonts/{fontstack}/{range}.pbf` },
    terrain: {
      enabled: terrain !== "off",
      tiles: terrain,
      maxzoom: 14,
      tileSize: 512,
      attribution:
        env.NEXT_PUBLIC_TERRAIN_ATTRIBUTION || 'Relief : <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">© Mapterhorn</a>',
    },
    ign: {
      enabled: env.NEXT_PUBLIC_IGN_ENABLED !== "false",
      tiles: ignTiles("GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2"),
      maxzoom: 19,
      bounds: FRANCE_BOUNDS,
      attribution: `Fond : ${IGN_LINK("© IGN – Plan IGN")}`,
    },
    slopes: {
      enabled: env.NEXT_PUBLIC_IGN_SLOPES_ENABLED !== "false",
      tiles: ignTiles("GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN"),
      maxzoom: 16,
      bounds: FRANCE_BOUNDS,
      // Courte, pour que les sources tiennent en deux lignes sur téléphone ; le détail est sur la page Sources.
      attribution: `Pentes : ${IGN_LINK("© IGN")}`,
    },
    ignPhoto: {
      enabled: env.NEXT_PUBLIC_IGN_PHOTO_ENABLED !== "false",
      tiles: ignTiles("ORTHOIMAGERY.ORTHOPHOTOS", "image/jpeg"),
      maxzoom: 19,
      bounds: FRANCE_BOUNDS,
      attribution: `Fond : ${IGN_LINK("© IGN – Photographies aériennes")}`,
    },
    ignTraces: {
      enabled: env.NEXT_PUBLIC_IGN_TRACES_ENABLED !== "false",
      tiles: ignTiles("TRACES.RANDO.HIVERNALE"),
      maxzoom: 16,
      bounds: FRANCE_BOUNDS,
      attribution: `Traces hivernales : ${IGN_LINK("© IGN")}, Fondation Petzl`,
    },
    ignRelief: {
      enabled: env.NEXT_PUBLIC_IGN_RELIEF_ENABLED !== "false",
      tiles: ignTiles("IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW"),
      maxzoom: 18,
      bounds: FRANCE_BOUNDS,
      attribution: `Relief fin : ${IGN_LINK("© IGN – LiDAR HD")}`,
    },
    swissMap: {
      enabled: env.NEXT_PUBLIC_SWISSTOPO_MAP_ENABLED !== "false",
      tiles: swissTiles("ch.swisstopo.pixelkarte-farbe", "jpeg"),
      maxzoom: 19,
      bounds: SWISS_BOUNDS,
      attribution: `Fond : ${SWISSTOPO_LINK}`,
    },
    swissPhoto: {
      // « swissimage-product » et non le fond « swissimage » : ce dernier complète hors de Suisse avec des images satellite de tiers.
      enabled: env.NEXT_PUBLIC_SWISSTOPO_PHOTO_ENABLED !== "false",
      tiles: swissTiles("ch.swisstopo.swissimage-product", "jpeg"),
      maxzoom: 19,
      bounds: SWISS_BOUNDS,
      attribution: `Photo : ${SWISSTOPO_LINK}`,
    },
    swissSki: {
      enabled: env.NEXT_PUBLIC_SWISSTOPO_ROUTES_ENABLED !== "false",
      tiles: swissTiles("ch.swisstopo-karto.skitouren", "png"),
      maxzoom: 17,
      bounds: SWISS_BOUNDS,
      attribution: `Itinéraires : ${SWISSTOPO_LINK}, CAS`,
    },
    swissSnowshoe: {
      enabled: env.NEXT_PUBLIC_SWISSTOPO_ROUTES_ENABLED !== "false",
      tiles: swissTiles("ch.swisstopo-karto.schneeschuhrouten", "png"),
      maxzoom: 17,
      bounds: SWISS_BOUNDS,
      attribution: `Itinéraires : ${SWISSTOPO_LINK}, CAS`,
    },
    weather: service(env.NEXT_PUBLIC_OPEN_METEO_URL || DEFAULT_OPEN_METEO),
    ensemble: service(env.NEXT_PUBLIC_OPEN_METEO_ENSEMBLE_URL || DEFAULT_OPEN_METEO_ENSEMBLE),
    avalanche: service(env.NEXT_PUBLIC_SLF_BULLETIN_URL || DEFAULT_SLF_BULLETIN),
    snowStations: service(env.NEXT_PUBLIC_SLF_SNOW_URL || DEFAULT_SLF_SNOW),
    nivoFr: service(env.NEXT_PUBLIC_MF_NIVO_URL || DEFAULT_MF_NIVO),
    meteoSwiss: service(env.NEXT_PUBLIC_METEOSWISS_SMN_URL || DEFAULT_METEOSWISS_SMN),
    tyrolStations: service(env.NEXT_PUBLIC_TYROL_STATIONS_URL || DEFAULT_TYROL_STATIONS),
    geosphere: service(env.NEXT_PUBLIC_GEOSPHERE_URL || DEFAULT_GEOSPHERE),
    bolzano: service(env.NEXT_PUBLIC_BOLZANO_METEO_URL || DEFAULT_BOLZANO_METEO),
    piemonte: service(env.NEXT_PUBLIC_PIEMONTE_METEO_URL || DEFAULT_PIEMONTE_METEO),
    trentino: service(env.NEXT_PUBLIC_METEOTRENTINO_URL || DEFAULT_METEOTRENTINO),
    hubeau: service(env.NEXT_PUBLIC_HUBEAU_URL || DEFAULT_HUBEAU),
    hydroCh: service(env.NEXT_PUBLIC_LINDAS_URL || DEFAULT_LINDAS),
    hydroAt: service(env.NEXT_PUBLIC_PEGEL_AT_URL || DEFAULT_PEGEL_AT),
    vigicrues: service(env.NEXT_PUBLIC_VIGICRUES_URL || DEFAULT_VIGICRUES),
    meteoalarm: service(env.NEXT_PUBLIC_METEOALARM_URL || DEFAULT_METEOALARM),
    euregio: service(env.NEXT_PUBLIC_EUREGIO_BULLETIN_URL || DEFAULT_EUREGIO_BULLETIN),
    incidents: service(env.NEXT_PUBLIC_INCIDENTS_URL || DEFAULT_INCIDENTS),
    aineva: service(env.NEXT_PUBLIC_AINEVA_BULLETIN_URL || DEFAULT_AINEVA_BULLETIN),
    aran: service(env.NEXT_PUBLIC_ARAN_BULLETIN_URL || DEFAULT_ARAN_BULLETIN),
    refuges: service(env.NEXT_PUBLIC_REFUGES_URL || DEFAULT_REFUGES),
    bisonFute: service(env.NEXT_PUBLIC_BISON_FUTE_URL || DEFAULT_BISON_FUTE),
    ignRoads: service(env.NEXT_PUBLIC_IGN_WFS_URL || DEFAULT_IGN_WFS),
    bolzanoRoads: service(env.NEXT_PUBLIC_BOLZANO_ROADS_URL || DEFAULT_BOLZANO_ROADS),
    departures: service(env.NEXT_PUBLIC_TRANSPORT_CH_URL || DEFAULT_TRANSPORT_CH),
    routes: {
      c2c: service(env.NEXT_PUBLIC_C2C_URL || DEFAULT_C2C),
      osm: chained(env.NEXT_PUBLIC_OVERPASS_URL || DEFAULT_OVERPASS),
      ch: service(env.NEXT_PUBLIC_SWISS_ROUTES_URL || DEFAULT_SWISS_ZONES),
      paca: service(env.NEXT_PUBLIC_PACA_ROUTES_URL || "https://www.datasud.fr/geoserver/parcs-naturels-regionaux-de-provence-alpes-cote-dazur/ows"),
      hg: service(env.NEXT_PUBLIC_HG_ROUTES_URL || "https://data.haute-garonne.fr/api/explore/v2.1/catalog/datasets/itineraires-promenades-randonnees-haute-garonne"),
      nav: service(env.NEXT_PUBLIC_NAVARRE_ROUTES_URL || "/data/sentiers-officiels/navarre-gr11.json"),
    },
    zones: {
      ch: service(env.NEXT_PUBLIC_SWISS_ZONES_URL || DEFAULT_SWISS_ZONES),
      fr: service(env.NEXT_PUBLIC_APICARTO_URL || DEFAULT_APICARTO),
      frWfs: service(env.NEXT_PUBLIC_FR_ZONES_WFS_URL || DEFAULT_FR_ZONES_WFS),
      vorarlberg: service(env.NEXT_PUBLIC_VORARLBERG_ZONES_URL || DEFAULT_VORARLBERG_ZONES),
      bolzano: service(env.NEXT_PUBLIC_BOLZANO_ZONES_URL || DEFAULT_BOLZANO_ZONES),
      spain: service(env.NEXT_PUBLIC_SPAIN_ZONES_URL || DEFAULT_SPAIN_ZONES),
    },
    search: {
      ign: service(env.NEXT_PUBLIC_IGN_SEARCH_URL || DEFAULT_IGN_SEARCH),
      osm: service(env.NEXT_PUBLIC_PHOTON_URL || DEFAULT_PHOTON),
    },
    dwdWms: service(env.NEXT_PUBLIC_DWD_WMS_URL || DEFAULT_DWD_WMS),
    rainviewer: service(env.NEXT_PUBLIC_RAINVIEWER_URL || DEFAULT_RAINVIEWER),
    eumetview: wmsService(env.NEXT_PUBLIC_EUMETVIEW_WMS_URL || DEFAULT_EUMETVIEW),
    gibs: wmsService(env.NEXT_PUBLIC_GIBS_WMTS_URL || DEFAULT_GIBS),
    accounts: accounts(env),
    catalogue: catalogue(env),
    guardians: { enabled: env.NEXT_PUBLIC_REFUGES_GARDIENS === "true" && accounts(env).enabled && catalogue(env).enabled },
    reviews: { enabled: env.NEXT_PUBLIC_REFUGES_AVIS === "true" && accounts(env).enabled && catalogue(env).enabled },
  };
}

function catalogue(env: Record<string, string | undefined>): Providers["catalogue"] {
  const enabled = env.NEXT_PUBLIC_CATALOGUE_ENABLED !== "false";
  return { enabled, languages: enabled ? openLanguages(env.NEXT_PUBLIC_REFUGES_LANGUES) : [] };
}

/** Allumé seulement si les trois valeurs sont là : sinon, ni l'URL ni la clé ne sortent d'ici. */
function accounts(env: Record<string, string | undefined>): Providers["accounts"] {
  const enabled = env.NEXT_PUBLIC_ACCOUNTS_ENABLED === "true" && !!env.NEXT_PUBLIC_SUPABASE_URL && !!env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return enabled ? { enabled, url: env.NEXT_PUBLIC_SUPABASE_URL!, publicKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! } : { enabled, url: "", publicKey: "" };
}

/** Configuration lue au moment du build (les variables `NEXT_PUBLIC_*` sont recopiées une à une par Next.js). */
export const providers = createProviders({
  NEXT_PUBLIC_OPENFREEMAP_URL: process.env.NEXT_PUBLIC_OPENFREEMAP_URL,
  NEXT_PUBLIC_TERRAIN_TILES: process.env.NEXT_PUBLIC_TERRAIN_TILES,
  NEXT_PUBLIC_TERRAIN_ATTRIBUTION: process.env.NEXT_PUBLIC_TERRAIN_ATTRIBUTION,
  NEXT_PUBLIC_IGN_ENABLED: process.env.NEXT_PUBLIC_IGN_ENABLED,
  NEXT_PUBLIC_IGN_SLOPES_ENABLED: process.env.NEXT_PUBLIC_IGN_SLOPES_ENABLED,
  NEXT_PUBLIC_IGN_PHOTO_ENABLED: process.env.NEXT_PUBLIC_IGN_PHOTO_ENABLED,
  NEXT_PUBLIC_IGN_TRACES_ENABLED: process.env.NEXT_PUBLIC_IGN_TRACES_ENABLED,
  NEXT_PUBLIC_IGN_RELIEF_ENABLED: process.env.NEXT_PUBLIC_IGN_RELIEF_ENABLED,
  NEXT_PUBLIC_SWISSTOPO_MAP_ENABLED: process.env.NEXT_PUBLIC_SWISSTOPO_MAP_ENABLED,
  NEXT_PUBLIC_SWISSTOPO_PHOTO_ENABLED: process.env.NEXT_PUBLIC_SWISSTOPO_PHOTO_ENABLED,
  NEXT_PUBLIC_SWISSTOPO_ROUTES_ENABLED: process.env.NEXT_PUBLIC_SWISSTOPO_ROUTES_ENABLED,
  NEXT_PUBLIC_IGN_SEARCH_URL: process.env.NEXT_PUBLIC_IGN_SEARCH_URL,
  NEXT_PUBLIC_PHOTON_URL: process.env.NEXT_PUBLIC_PHOTON_URL,
  NEXT_PUBLIC_OPEN_METEO_URL: process.env.NEXT_PUBLIC_OPEN_METEO_URL,
  NEXT_PUBLIC_OPEN_METEO_ENSEMBLE_URL: process.env.NEXT_PUBLIC_OPEN_METEO_ENSEMBLE_URL,
  NEXT_PUBLIC_CATALOGUE_ENABLED: process.env.NEXT_PUBLIC_CATALOGUE_ENABLED,
  NEXT_PUBLIC_REFUGES_LANGUES: process.env.NEXT_PUBLIC_REFUGES_LANGUES,
  NEXT_PUBLIC_REFUGES_GARDIENS: process.env.NEXT_PUBLIC_REFUGES_GARDIENS,
  NEXT_PUBLIC_REFUGES_AVIS: process.env.NEXT_PUBLIC_REFUGES_AVIS,
  NEXT_PUBLIC_SLF_BULLETIN_URL: process.env.NEXT_PUBLIC_SLF_BULLETIN_URL,
  NEXT_PUBLIC_SLF_SNOW_URL: process.env.NEXT_PUBLIC_SLF_SNOW_URL,
  NEXT_PUBLIC_MF_NIVO_URL: process.env.NEXT_PUBLIC_MF_NIVO_URL,
  NEXT_PUBLIC_METEOSWISS_SMN_URL: process.env.NEXT_PUBLIC_METEOSWISS_SMN_URL,
  NEXT_PUBLIC_TYROL_STATIONS_URL: process.env.NEXT_PUBLIC_TYROL_STATIONS_URL,
  NEXT_PUBLIC_GEOSPHERE_URL: process.env.NEXT_PUBLIC_GEOSPHERE_URL,
  NEXT_PUBLIC_BOLZANO_METEO_URL: process.env.NEXT_PUBLIC_BOLZANO_METEO_URL,
  NEXT_PUBLIC_PIEMONTE_METEO_URL: process.env.NEXT_PUBLIC_PIEMONTE_METEO_URL,
  NEXT_PUBLIC_METEOTRENTINO_URL: process.env.NEXT_PUBLIC_METEOTRENTINO_URL,
  NEXT_PUBLIC_HUBEAU_URL: process.env.NEXT_PUBLIC_HUBEAU_URL,
  NEXT_PUBLIC_LINDAS_URL: process.env.NEXT_PUBLIC_LINDAS_URL,
  NEXT_PUBLIC_PEGEL_AT_URL: process.env.NEXT_PUBLIC_PEGEL_AT_URL,
  NEXT_PUBLIC_VIGICRUES_URL: process.env.NEXT_PUBLIC_VIGICRUES_URL,
  NEXT_PUBLIC_METEOALARM_URL: process.env.NEXT_PUBLIC_METEOALARM_URL,
  NEXT_PUBLIC_EUREGIO_BULLETIN_URL: process.env.NEXT_PUBLIC_EUREGIO_BULLETIN_URL,
  NEXT_PUBLIC_INCIDENTS_URL: process.env.NEXT_PUBLIC_INCIDENTS_URL,
  NEXT_PUBLIC_AINEVA_BULLETIN_URL: process.env.NEXT_PUBLIC_AINEVA_BULLETIN_URL,
  NEXT_PUBLIC_ARAN_BULLETIN_URL: process.env.NEXT_PUBLIC_ARAN_BULLETIN_URL,
  NEXT_PUBLIC_REFUGES_URL: process.env.NEXT_PUBLIC_REFUGES_URL,
  NEXT_PUBLIC_BISON_FUTE_URL: process.env.NEXT_PUBLIC_BISON_FUTE_URL,
  NEXT_PUBLIC_IGN_WFS_URL: process.env.NEXT_PUBLIC_IGN_WFS_URL,
  NEXT_PUBLIC_BOLZANO_ROADS_URL: process.env.NEXT_PUBLIC_BOLZANO_ROADS_URL,
  NEXT_PUBLIC_TRANSPORT_CH_URL: process.env.NEXT_PUBLIC_TRANSPORT_CH_URL,
  NEXT_PUBLIC_C2C_URL: process.env.NEXT_PUBLIC_C2C_URL,
  NEXT_PUBLIC_OVERPASS_URL: process.env.NEXT_PUBLIC_OVERPASS_URL,
  NEXT_PUBLIC_SWISS_ROUTES_URL: process.env.NEXT_PUBLIC_SWISS_ROUTES_URL,
  NEXT_PUBLIC_PACA_ROUTES_URL: process.env.NEXT_PUBLIC_PACA_ROUTES_URL,
  NEXT_PUBLIC_HG_ROUTES_URL: process.env.NEXT_PUBLIC_HG_ROUTES_URL,
  NEXT_PUBLIC_NAVARRE_ROUTES_URL: process.env.NEXT_PUBLIC_NAVARRE_ROUTES_URL,
  NEXT_PUBLIC_DWD_WMS_URL: process.env.NEXT_PUBLIC_DWD_WMS_URL,
  NEXT_PUBLIC_RAINVIEWER_URL: process.env.NEXT_PUBLIC_RAINVIEWER_URL,
  NEXT_PUBLIC_EUMETVIEW_WMS_URL: process.env.NEXT_PUBLIC_EUMETVIEW_WMS_URL,
  NEXT_PUBLIC_GIBS_WMTS_URL: process.env.NEXT_PUBLIC_GIBS_WMTS_URL,
  NEXT_PUBLIC_ACCOUNTS_ENABLED: process.env.NEXT_PUBLIC_ACCOUNTS_ENABLED,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_SWISS_ZONES_URL: process.env.NEXT_PUBLIC_SWISS_ZONES_URL,
  NEXT_PUBLIC_APICARTO_URL: process.env.NEXT_PUBLIC_APICARTO_URL,
  NEXT_PUBLIC_FR_ZONES_WFS_URL: process.env.NEXT_PUBLIC_FR_ZONES_WFS_URL,
  NEXT_PUBLIC_VORARLBERG_ZONES_URL: process.env.NEXT_PUBLIC_VORARLBERG_ZONES_URL,
  NEXT_PUBLIC_BOLZANO_ZONES_URL: process.env.NEXT_PUBLIC_BOLZANO_ZONES_URL,
  NEXT_PUBLIC_SPAIN_ZONES_URL: process.env.NEXT_PUBLIC_SPAIN_ZONES_URL,
});

/** Le bulletin se lit dans l'onglet Météo : sans lui, rien ne l'affiche. */
export const bulletinAvailable = providers.weather.enabled && providers.avalanche.enabled;
export const euregioAvailable = providers.weather.enabled && providers.euregio.enabled;
export const ainevaAvailable = providers.weather.enabled && providers.aineva.enabled;
export const aranAvailable = providers.weather.enabled && providers.aran.enabled;
/** Le bloc « Cours d'eau » s'affiche dès qu'une de ses sources est ouverte. */
export const waterAvailable = [providers.hubeau, providers.hydroCh, providers.hydroAt, providers.bolzano, providers.vigicrues].some((source) => source.enabled);
