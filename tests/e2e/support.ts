import { readFileSync } from "node:fs";
import path from "node:path";
import { test as base, expect, type Locator, type Page } from "@playwright/test";
import type { ActivityId } from "../../src/features/preparation-sorties/logique/sortie/rating";
import { RELAYED_SOURCES } from "../../src/features/sante-des-sources/logique/sources";
import { massifById, parseBra } from "../../src/features/meteo-avalanches/avalanches/logique/bra";
import { parseC2cList, parseC2cRoute } from "../../src/features/itineraires/logique/c2c";
import { overpassQuery, overpassRequest } from "../../src/shared/osm/osm-server";
import { buildCols } from "../../src/features/routes-et-cols/logique/cols-build";
import { parseNavarre } from "../../src/features/routes-et-cols/logique/navarre";
import { getDirection } from "../../src/ui/styles/directions";
import { ACTIVE_DIRECTION } from "../../src/ui/styles/tokens";

const { light, dark } = getDirection(ACTIVE_DIRECTION);
/** Palette du site, hors accueil : les parcours la lisent ici pour suivre un changement de couleurs. */
export const PALETTE = { light, dark };
/** Une couleur `#rrggbb` telle que `getComputedStyle` l'écrit. */
export const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

export const fixture = (name: string) => path.join(__dirname, "..", "fixtures", name);
const demTile = readFileSync(fixture("network/dem-1500m.webp"));
const ignTile = readFileSync(fixture("network/tuile-ign.png"));
/** EUMETView sert du JPEG pour Geo Colour, même quand on demande du PNG : le faux serveur aussi. */
const eumetviewTile = readFileSync(fixture("network/tuile-eumetview.jpg"));
const routeFixture = (name: string): unknown => JSON.parse(readFileSync(fixture(`routes/${name}.json`), "utf8"));

/** Même longueur que la mention réelle du fournisseur : les sources doivent tenir sur un petit écran. */
const OPENFREEMAP_CREDIT = "OpenFreeMap © OpenMapTiles Data from OpenStreetMap";

/**
 * Prévision inventée, à la forme d'Open-Meteo : 168 heures à partir de trois heures avant maintenant, valeurs
 * constantes. L'isotherme 0 °C s'arrête après 30 heures, pour vérifier qu'un vide reste un vide.
 */
function forecastBody() {
  const start = Math.floor(Date.now() / 3_600_000) * 3600 - 3 * 3600;
  const time = Array.from({ length: 168 }, (_, i) => start + i * 3600);
  const column = (value: number, until = 168) => time.map((_, i) => (i < until ? value : null));
  return {
    latitude: 45.0014, longitude: 6.2978, elevation: 3135, timezone: "Europe/Paris",
    hourly_units: {
      time: "unixtime", temperature_2m: "°C", wind_speed_10m: "km/h", wind_gusts_10m: "km/h", wind_direction_10m: "°",
      precipitation: "mm", snowfall: "cm", cloud_cover: "%", freezing_level_height: "m", weather_code: "wmo code",
    },
    hourly: {
      time, temperature_2m: column(-5.4), wind_speed_10m: column(15.2), wind_gusts_10m: column(41.8), wind_direction_10m: column(315),
      precipitation: column(0.4), snowfall: column(0.28), cloud_cover: column(80), freezing_level_height: column(2730, 30), weather_code: column(73),
    },
  };
}

/**
 * Nuages, orage et vent en altitude libre, inventés, à la forme d'Open-Meteo. La limite pluie-neige s'arrête après
 * 134 heures, comme observé le 24/12/2026 : le reste doit rester « n. f. ». Seules les variables demandées reviennent ;
 * les nuages bas changent avec le modèle, pour voir lequel est affiché.
 */
function aloftBody(url: URL) {
  const asked = url.searchParams.get("hourly")!.split(",");
  const low = { dwd_icon_seamless: 20, meteofrance_seamless: 30, meteoswiss_icon_seamless: 40 }[url.searchParams.get("models")!]!;
  const body = forecastBody();
  const time = body.hourly.time;
  const column = (value: number, until = 168) => time.map((_, i) => (i < until ? value : null));
  return {
    ...body,
    // Sans descente d'échelle, l'altitude rendue est celle de la maille.
    ...(url.searchParams.get("elevation") === "nan" && { elevation: 1200 }),
    hourly_units: {
      time: "unixtime", cloud_cover_low: "%", cloud_cover_mid: "%", cloud_cover_high: "%", sunshine_duration: "s", precipitation_probability: "%",
      snowfall_height: "m", cape: "J/kg",
      ...Object.fromEntries(asked.flatMap((name) => name.endsWith("hPa") ? [[name, name.startsWith("wind_speed") ? "km/h" : name.startsWith("wind_direction") ? "°" : "m"]] : [])),
    },
    hourly: Object.fromEntries(Object.entries({
      time, cloud_cover_low: column(low), cloud_cover_mid: column(45), cloud_cover_high: column(70), sunshine_duration: column(1800),
      precipitation_probability: column(35), snowfall_height: column(2350, 134), cape: column(120),
      wind_speed_850hPa: column(12), wind_direction_850hPa: column(315), geopotential_height_850hPa: column(1508),
      wind_speed_600hPa: column(71), wind_direction_600hPa: column(315), geopotential_height_600hPa: column(4278),
      wind_speed_700hPa: column(38), wind_direction_700hPa: column(315), geopotential_height_700hPa: column(3087),
    }).filter(([name]) => name === "time" || asked.includes(name))),
  };
}

/**
 * Comparaison inventée, à la forme d'Open-Meteo : quatre modèles, valeurs constantes. Météo-France et MétéoSuisse
 * s'arrêtent avant la fin (104 et 128 heures), comme observé le 14/12/2026 : le reste doit rester « n. f. ».
 */
function compareBody() {
  const start = Math.floor(Date.now() / 3_600_000) * 3600 - 3 * 3600;
  const time = Array.from({ length: 168 }, (_, i) => start + i * 3600);
  const column = (value: number, until = 168) => time.map((_, i) => (i < until ? value : null));
  const models: Record<string, number> = { dwd_icon_seamless: 168, meteoswiss_icon_seamless: 128, meteofrance_seamless: 104, ecmwf_ifs: 168 };
  const units: Record<string, string> = {};
  const hourly: Record<string, unknown> = { time };
  for (const [model, until] of Object.entries(models)) {
    units[`temperature_2m_${model}`] = "°C"; units[`wind_gusts_10m_${model}`] = "km/h"; units[`precipitation_${model}`] = "mm"; units[`snowfall_${model}`] = "cm";
    hourly[`temperature_2m_${model}`] = column(-5.4, until);
    hourly[`wind_gusts_10m_${model}`] = column(41.8, until);
    hourly[`precipitation_${model}`] = column(0.4, until);
    hourly[`snowfall_${model}`] = column(0.28, until);
  }
  return { latitude: 45.0014, longitude: 6.2978, timezone: "Europe/Paris", hourly_units: units, hourly };
}

/**
 * Modèles à maille fine, inventés : AROME HD sans neige et 55 heures, les autres 72. Aux Pyrénées (latitude sous 43,5),
 * seuls AROME HD et ECMWF reviennent, comme observé le 27/12/2026. Données fictives, réservées aux parcours.
 */
function fineBody(url: URL) {
  const body = compareBody();
  const time = body.hourly.time as number[];
  const models = Number(url.searchParams.get("latitude")) < 43.5 ? ["meteofrance_arome_france_hd", "ecmwf_ifs"] : url.searchParams.get("models")!.split(",");
  const column = (value: number | null, until: number) => time.map((_, i) => (i < until ? value : null));
  const units: Record<string, string> = {};
  const hourly: Record<string, unknown> = { time };
  models.forEach((model, index) => {
    const until = model === "meteofrance_arome_france_hd" ? 55 : 72;
    units[`temperature_2m_${model}`] = "°C"; units[`wind_gusts_10m_${model}`] = "km/h"; units[`precipitation_${model}`] = "mm"; units[`snowfall_${model}`] = "cm";
    hourly[`temperature_2m_${model}`] = column(-4, until);
    hourly[`wind_gusts_10m_${model}`] = column(30 + index * 12, until);
    hourly[`precipitation_${model}`] = column(0.4, until);
    hourly[`snowfall_${model}`] = column(model === "meteofrance_arome_france_hd" ? null : 0.3, until);
  });
  return { ...body, hourly_units: units, hourly };
}

/** Scénarios inventés : 40 membres sur cinq jours, rafales étagées de 20 à 59 km/h. Données fictives. */
function ensembleBody() {
  const start = Math.floor(Date.now() / 86_400_000) * 86_400 - 3600;
  const time = Array.from({ length: 120 }, (_, i) => start + i * 3600);
  const units: Record<string, string> = { time: "unixtime" };
  const hourly: Record<string, unknown> = { time };
  for (let member = 0; member < 40; member += 1) {
    const suffix = member ? `_member${String(member).padStart(2, "0")}` : "";
    units[`wind_gusts_10m${suffix}`] = "km/h"; units[`precipitation${suffix}`] = "mm";
    hourly[`wind_gusts_10m${suffix}`] = time.map(() => 20 + member);
    hourly[`precipitation${suffix}`] = time.map(() => (member < 20 ? 0 : 0.1));
  }
  return { latitude: 45.55, longitude: 6.55, timezone: "Europe/Paris", hourly_units: units, hourly };
}

/** Neige des scénarios, inventée : le membre n donne n mm (n/10 cm) par heure les heures paires. CH1 sur 2 jours, les autres sur 5. */
function scenarioSnowBody(model: string) {
  const [members, days, elevation] = model === "meteoswiss_icon_ch1" ? [11, 2, 1051] : [21, 5, 1381];
  const start = Math.floor(Date.now() / 86_400_000) * 86_400 - 3600;
  const time = Array.from({ length: days * 24 }, (_, i) => start + i * 3600);
  const names = Array.from({ length: members }, (_, member) => (member ? `snowfall_member${String(member).padStart(2, "0")}` : "snowfall"));
  return {
    timezone: "Europe/Paris", elevation, hourly_units: Object.fromEntries(names.map((name) => [name, "cm"])),
    hourly: { time, ...Object.fromEntries(names.map((name, member) => [name, time.map((_, i) => (i % 2 ? 0 : member / 10))])) },
  };
}

/**
 * Prévision à plusieurs altitudes, à la forme d'Open-Meteo : une liste, un lieu par altitude demandée. La température vaut
 * moins l'altitude divisée par 100 ; une autre isotherme par étage, comme l'a montré la réponse réelle du 21/12/2026.
 */
function levelsBody(url: URL) {
  return (url.searchParams.get("elevation") ?? "").split(",").map((raw, index) => {
    const elevation = Number(raw);
    const body = forecastBody();
    const time = body.hourly.time;
    return {
      ...body, elevation,
      hourly_units: { ...body.hourly_units, snow_depth: "m", cape: "J/kg" },
      // Neige au sol du modèle en mètres, comme le service : 0,5 m, 0,6 m, 0,7 m selon l'étage.
      hourly: { ...body.hourly, cape: time.map(() => 120), snow_depth: time.map(() => 0.5 + index * 0.1), temperature_2m: time.map(() => -elevation / 100), freezing_level_height: time.map(() => 2000 + index * 100) },
    };
  });
}

/** 14 jours inventés : 3 cm de neige à midi trois jours de suite, le reste sec et sous 0 °C. Données fictives. */
function pastBody(url: URL) {
  const start = Math.floor(Date.now() / 86_400_000) * 86_400 - 13 * 86_400;
  const time = Array.from({ length: 14 * 24 }, (_, i) => start + i * 3600);
  return (url.searchParams.get("elevation") ?? "").split(",").map((elevation) => ({
    latitude: 45, longitude: 6, elevation: Number(elevation), timezone: "UTC",
    hourly_units: { time: "unixtime", temperature_2m: "°C", snowfall: "cm", rain: "mm", showers: "mm", wind_gusts_10m: "km/h", wind_direction_10m: "°", freezing_level_height: "m" },
    hourly: {
      time, temperature_2m: time.map(() => -5), snowfall: time.map((_, i) => ([84, 108, 132].includes(i) ? 3 : 0)), rain: time.map(() => 0), showers: time.map(() => 0),
      wind_gusts_10m: time.map((_, i) => (i === 110 ? 80 : 20)), wind_direction_10m: time.map(() => 315), freezing_level_height: time.map(() => 900),
    },
  }));
}

/** Stations et mesures de neige inventées, à la forme du relais d'AlpiSafe. Données fictives, réservées aux parcours. */
function snowBody(url: URL) {
  const stations = [
    { code: "FIC1", label: "Station fictive", lat: 46.0, lon: 9.62, lng: 9.62, elevation: 2300, type: "SNOW_FLAT" },
    { code: "FIC2", label: "Station lointaine fictive", lat: 46.2, lon: 9.7, lng: 9.7, elevation: 2600, type: "SNOW_FLAT" },
  ];
  const requested = url.searchParams.get("stations");
  const wind = [
    { code: "FIC3", label: "Crête fictive", lat: 46.01, lng: 9.63, elevation: 2900, type: "WIND" },
    { code: "FIC4", label: "Crête éloignée fictive", lat: 46.21, lng: 9.7, elevation: 3000, type: "WIND" },
  ];
  if (requested === null) return { status: "ok", stations: [...stations, ...wind], receivedAt: Date.now() };
  const ages: Record<string, [number, number]> = { FIC1: [20 * 60, 85], FIC2: [5 * 3600, 120] };
  const now = Math.floor(Date.now() / 1000);
  const weather = { at: now - 20 * 60, air: -6.4, windKmh: 32, gustKmh: 58, windFrom: 225 };
  const readings = requested.split(",").map((code) =>
    wind.some((station) => station.code === code) ? { code, measuredAt: null, depth: null, weather } : { code, measuredAt: now - ages[code][0], depth: ages[code][1], ...(code === "FIC1" ? { weather, history: [{ at: now - 2 * 86400, depth: 70 }, { at: now - 86400, depth: 92 }, { at: now - ages[code][0], depth: 85 }] } : {}) });
  return { status: "ok", readings, receivedAt: Date.now() };
}

/** Stations du Tyrol inventées près du Stubai : une de neige, une de vent ancienne. Données fictives. */
function tyrolBody() {
  const now = Math.floor(Date.now() / 1000);
  const empty = { depth: null, depthChange24: null, air: null, windKmh: null, gustKmh: null, windFrom: null };
  const stations = [
    { ...empty, id: "t1", name: "Alpage fictif", lat: 47.0, lng: 11.11, elevation: 2100, measuredAt: now - 20 * 60, depth: 95.4, depthChange24: -3.2, air: -5.6 },
    { ...empty, id: "t2", name: "Arête fictive", lat: 47.01, lng: 11.1, elevation: 3000, measuredAt: now - 5 * 3600, air: -9, windKmh: 32, gustKmh: 58, windFrom: 225 },
  ];
  return { status: "ok", stations, receivedAt: Date.now(), lastModified: null };
}

/** Stations d'Autriche inventées près du Grossglockner. Données fictives. */
function alpineBody(source: "geosphere" | "bolzano" | "piemonte" | "trentino") {
  const now = Math.floor(Date.now() / 1000);
  const empty = { depth: null, air: null, windKmh: null, gustKmh: null, windFrom: null };
  const sites = {
    geosphere: [
      { ...empty, id: "g1", name: "Alpe fictive de Salzbourg", lat: 47.1, lng: 12.81, elevation: 2100, measuredAt: now - 20 * 60, depth: 119.4, air: -4.4, windKmh: 18, gustKmh: 36, windFrom: 270 },
      { ...empty, id: "g2", name: "Sommet fictif de Salzbourg", lat: 47.11, lng: 12.8, elevation: 2900, measuredAt: now - 4 * 3600, air: -9, windKmh: 29, gustKmh: 54, noDepth: true },
    ],
    bolzano: [
      { ...empty, id: "b1", name: "Alpage fictif du Haut-Adige", lat: 46.6, lng: 11.31, elevation: 2100, measuredAt: now - 20 * 60, depth: 68.8, air: -3.2, windKmh: 9, gustKmh: 36, windFrom: 270, times: { gustKmh: now - 65 * 60, windFrom: now - 70 * 60 } },
    ],
    piemonte: [
      { ...empty, id: "p1", name: "Colle fictif du Piémont", lat: 45.2, lng: 7.11, elevation: 2305, measuredAt: now - 26 * 3600, depth: 43 },
    ],
    trentino: [
      { ...empty, id: "T0103", name: "Station fictive du Trentin", lat: 46.42, lng: 11.19, elevation: 2012, measuredAt: now - 20 * 60, depth: 85, air: -4.4, windKmh: 18, gustKmh: 36, windFrom: 270 },
    ],
  };
  return { status: "ok", partial: false, stations: sites[source], receivedAt: Date.now() };
}

function plotsBody() {
  const measuredAt = Math.floor(Date.now() / 1000) - 6 * 3600;
  return { status: "ok", posts: [{ code: "FICP", label: "Site de mesure fictif", lat: 46.0, lng: 9.6, elevation: 1600, measuredAt, depth: 40, fresh: null }], receivedAt: Date.now() };
}

/** Poste français fictif, placé au même endroit que les stations fictives pour que les parcours le trouvent. */
function nivoBody() {
  const measuredAt = Math.floor(Date.now() / 1000) - 30 * 3600;
  const post = { code: "9999", label: "Poste fictif", lat: 46.0, lng: 9.61, elevation: 2080, measuredAt, depth: 86, fresh: null, air: -11.5, windKmh: 0, windFrom: null, snowSurface: null, drift: 3, avalanche: null, history: [{ at: measuredAt - 86400, depth: 80 }, { at: measuredAt, depth: 86 }] };
  return { status: "ok", posts: [post], receivedAt: Date.now() };
}

/** Événements routiers inventés autour du départ de la trace fictive, à la forme du relais d'AlpiSafe. */
function bisonBody(down: Set<string>) {
  const now = Date.now();
  const age = down.has("bison-stale") ? 7 : down.has("bison-old") ? 3 : 0;
  const event = (id: string, lat: number, extra: object) => ({
    id, source: "bison", natures: ["closed"], road: "D000", place: "Commune fictive", text: ["Route coupée, annonce fictive."], lang: "fr",
    start: now - 86_400_000, end: null, endAt: null, periods: null, published: now - 3_600_000, emitter: "Direction fictive des routes",
    points: [{ lat, lng: 6.405 }], ...extra,
  });
  const end = now + 90 * 86_400_000;
  return {
    status: "ok", publishedAt: now - age * 3_600_000 - 60_000,
    events: down.has("roads-empty") ? [] : [
      event("loin", 45.2, { road: "N000", natures: ["works"], text: ["Travaux fictifs."], start: now + 5 * 86_400_000 }),
      event("col", 45.05, { natures: ["winterClosed"], text: ["Fermeture fictive du col."], end, endAt: end }),
      event("fini", 45.05, { road: "D999", end: now - 1000, endAt: now - 1000 }),
      event("ailleurs", 46.5, { road: "D888" }),
    ],
  };
}

/** Fermetures saisonnières inventées, à la forme du WFS de l'IGN. */
function closuresBody(down: Set<string>) {
  const feature = (cpx_numero: string, lat: number, periode_de_fermeture: string) => ({
    type: "Feature", geometry: { type: "LineString", coordinates: [[6.405, lat, 2000]] }, properties: { cpx_numero, periode_de_fermeture, date_modification: "2025-12-07T15:00:00Z" },
  });
  const features = down.has("roads-empty") ? [] : [feature("D000", 45.08, '[{"cycle": "Hiver", "periode": "M12D1-M4D30"}]')];
  return { type: "FeatureCollection", features, numberMatched: features.length, numberReturned: features.length };
}

/** Annonce inventée de la province de Bolzano, à la forme d'Open Data Hub. */
function announcementsBody() {
  return {
    TotalPages: 1,
    Items: [{
      Id: "fictive", Active: true, TagIds: ["announcement:traffic-event", "traffic-event:closure"], StartTime: "2025-11-01T23:00:00Z", EndTime: null,
      LastChange: "2026-11-26T09:40:00Z", LicenseInfo: { License: "CC0" }, Geo: { position: { Latitude: 46.52, Longitude: 11.36 } },
      Detail: { it: { BaseText: "Passo fittizio: CHIUSURA INVERNALE." }, de: { BaseText: "Fiktiver Pass: WINTERSPERRE." } },
    }],
  };
}

export type Network = { requests: Array<{ method: string; url: string }>; down: Set<"italie-aran" | "swisstopo" | "swiss-routes" | "ign" | "photo" | "traces" | "lidar" | "slopes" | "terrain" | "search" | "search-busy" | "search-pyrenees" | "weather" | "weather-busy" | "weather-no-elevation" | "snow-model-empty" | "snow-model-zero" | "snow" | "avalanche" | "avalanche-expired" | "euregio" | "euregio-expired" | "refuges" | "refuges-empty" | "refuges-comments" | "refuges-closed" | "webcams" | "webcams-empty" | "c2c" | "osm" | "osm-busy" | "stops-empty" | "stops-many" | "bra" | "bra-none" | "bra-expired" | "dwd" | "rainviewer" | "eumetsat" | "gibs" | "weather-outside" | "snow-fr" | "snow-at" | "geosphere" | "bolzano" | "piemonte" | "trentino" | "meteoswiss" | "incidents" | "bison" | "bison-old" | "bison-stale" | "roads-empty" | "ign-wfs" | "roads-bolzano" | "navarre" | "cols-file" | "sources">; unexpected: string[] };

/** État des sources, à la forme de la route d'AlpiSafe : « snow » coupe les mesures du SLF, webcams jamais testées. */
function healthBody(down: Set<string>) {
  const checkedAt = Date.now();
  const sources = RELAYED_SOURCES.map(({ id }) => {
    const state = id === "webcams" ? "untested" : id === "slf-neige" && down.has("snow") ? "failed" : "ok";
    // Comme la vraie route hors saison : « aucun bulletin » est une réponse sans heure de réception.
    return state === "ok" && id !== "meteofrance-bulletin" ? { id, state, receivedAt: checkedAt - 5 * 60_000 } : { id, state };
  });
  return { checkedAt, sources };
}

/** Fichier « t now » inventé d'une station de MétéoSuisse : une mesure il y a 20 min, heure en UTC, pluie non fournie. */
function meteoSwissCsv(url: URL) {
  const code = url.pathname.split("/").at(-2)!.toUpperCase();
  const at = new Date(Date.now() - 20 * 60_000).toISOString();
  const stamp = `${at.slice(8, 10)}.${at.slice(5, 7)}.${at.slice(0, 4)} ${at.slice(11, 16)}`;
  return [
    "station_abbr;reference_timestamp;tre200s0;ure200s0;fu3010z0;dkl010z0;fu3010z1;rre150z0;sre000z0;htoauts0",
    `${code};${stamp};-3.2;71;18;225;40;;7;52`,
  ].join("\n");
}

const place = (coordinates: [number, number], properties: Record<string, unknown>) => ({ type: "Feature", geometry: { type: "Point", coordinates }, properties });
/** Lieux inventés pour les parcours : aucun ne correspond à un lieu réel. */
const IGN_PLACES = [
  place([6.4079, 45.0641], { toponym: "Col Fictif", category: ["col", "détail orographique"], city: ["La Grave"], depcode: ["05"] }),
  place([6.36, 44.92], { toponym: "Refuge Fictif", category: ["refuge"], city: ["Vallouise-Pelvoux"], depcode: ["05"] }),
];
const OSM_PLACES = [
  place([7.0436, 45.9996], { name: "Cabane Fictive", osm_key: "tourism", osm_value: "alpine_hut", city: "Orsières", county: "Entremont", state: "Valais", country: "Suisse" }),
];

/**
 * Bulletin inventé, à la forme relayée par AlpiSafe : la zone entoure la vue d'ouverture de la carte (46 N, 9,6 E).
 * Données fictives, réservées aux parcours.
 */
/** Bulletin fictif de Météo-France, lu comme le ferait le relais, recalé sur maintenant (ou sur avant-hier). */
function braBody(url: URL, down: Set<string>) {
  if (down.has("bra-none")) return { status: "none" };
  const massif = massifById(Number(url.searchParams.get("massif")))!;
  const read = parseBra(readFileSync(fixture("bra-belledonne.xml"), "utf8"))!;
  const now = Date.now() - (down.has("bra-expired") ? 48 * 3_600_000 : 0);
  return {
    status: "ok", receivedAt: Date.now(),
    bulletin: { ...read, massifId: massif.id, massif: massif.name, publishedAt: now - 3_600_000, writtenAt: now - 3_600_000, validTo: now + 20 * 3_600_000 },
  };
}

function bulletinBody(expired: boolean) {
  const hour = 3_600_000;
  const now = Date.now() - (expired ? 48 * hour : 0);
  return {
    status: "ok", receivedAt: Date.now(),
    bulletins: [{
      id: "fictif", publishedAt: now - 2 * hour, validFrom: now - 2 * hour, validTo: now + 22 * hour, nextUpdate: now + 10 * hour,
      regions: ["Région Fictive"],
      ratings: [{ level: 3, word: "marqué", subdivision: "−", period: "all_day" }],
      problems: [{ type: "persistent_weak_layers", label: "Neige ancienne (couches fragiles persistantes)", period: "all_day", elevation: "au-dessus de 2600 m", aspects: ["N", "NE"], text: "Commentaire fictif du bulletin." }],
      // Deux zones : un grand carré (vue de départ d'avant, GPX fictifs à 46 N / 9,6 E) et un petit carré autour de la vue de départ actuelle (45,55 N / 6,55 E).
      rings: [[[[8.6, 45.0], [10.6, 45.0], [10.6, 47.0], [8.6, 47.0], [8.6, 45.0]]], [[[6.3, 45.3], [6.8, 45.3], [6.8, 45.8], [6.3, 45.8], [6.3, 45.3]]]],
    }],
  };
}

/** Avalanches inventées, à la forme relayée par AlpiSafe (aucun champ de personne). Données fictives. */
function incidentsBody(region: string) {
  const at = (days: number) => Date.now() - days * 86_400_000;
  const event = (id: string, days: number, place: string, lat: number, lng: number) => ({
    id, region, at: at(days), timeAccuracy: "PT1H", place, lat, lng, locationAccuracyM: 100, elevation: 2450, elevationAccuracyM: 50,
    aspect: "NO", aspectUncertain: false, type: "slab", size: "medium", trigger: "spontane", remote: false, status: null, publishedAt: at(days - 0.5), url: `https://avalanche.report/incidents?incident=${id}`,
  });
  const incidents = region === "AT-07" ? [event("fictif-1", 2, "Pointe Fictive", 47.11, 11.12), event("fictif-2", 30, "Col Inventé", 47.13, 11.05)] : [];
  return { status: "ok", receivedAt: Date.now(), incidents };
}

/**
 * Bulletin inventé, à la forme relayée par AlpiSafe pour l'Euregio et Carinthie : la zone couvre le massif
 * « Ortles-Cevedale » (Tyrol, Haut-Adige, Trentin) mais pas « Mont-Blanc » (France). Données fictives.
 */
function euregioBody(expired: boolean) {
  const hour = 3_600_000;
  const now = Date.now() - (expired ? 48 * hour : 0);
  return {
    status: "ok", receivedAt: Date.now(),
    bulletins: [{
      id: "fictif-euregio", publishedAt: now - 2 * hour, validFrom: now - 2 * hour, validTo: now + 22 * hour, nextUpdate: now + 10 * hour,
      regions: ["Région Fictive du Tyrol"],
      summary: "Point fictif du bulletin de l’Euregio.",
      attribution: [{ name: "Service d’alerte avalanches de la province du Tyrol", url: "https://avalanche.report" }],
      ratings: [{ level: 2, word: "limité", subdivision: "", period: "all_day" }],
      problems: [{ type: "wind_slab", label: "Neige soufflée", period: "all_day", elevation: "au-dessus de 2000 m", aspects: ["N", "NE"], text: "Problème fictif du bulletin de l’Euregio." }],
      sections: [{ heading: "Activité avalancheuse", text: "Activité fictive du bulletin de l’Euregio." }],
      rings: [[[[9.5, 45.5], [13, 45.5], [13, 47.5], [9.5, 47.5], [9.5, 45.5]]]],
    }],
  };
}

/**
 * Hébergements inventés, à la forme de refuges.info, posés près du milieu du rectangle demandé : une cabane
 * fermée, un gîte, et un troisième hors de portée. Aucun ne correspond à un lieu réel.
 */
function hutsBody(url: URL, closed: boolean) {
  if (url.searchParams.get("type_points") === "23,3") {
    const [w, s, e, n] = url.searchParams.get("bbox")!.split(",").map(Number);
    const at = [(w + e) / 2, (s + n) / 2] as const;
    const point = (id: number, nom: string, type: number) => place([at[0], at[1] + id / 10000], {
      id, nom, type: { id: type }, coord: { alt: 1800 }, date: { derniere_modif: "2025-06-05 12:00:00+02" },
      lien: `https://www.refuges.info/point/${id}/fictif/`, remarque: { nom: "Remarque", valeur: "Texte inventé sur ce point." },
    });
    return { features: [point(21, "Fontaine Inventée", 23), point(22, "Passage Fictif", 3)] };
  }
  const hut = (id: number, nom: string, type: string, lng: number, lat: number, properties: Record<string, unknown>) => ({
    ...place([lng, lat], { id, nom, type: { valeur: type }, lien: `https://www.refuges.info/point/${id}/fictif/`, ...properties }),
  });
  if (url.pathname === "/api/commentaires") {
    const comment = (id: number, texte: string, auteur: string, written: string) => ({ id_point: 1, id_commentaire: id, date_commentaire: `${written} 10:00:00+02`, texte_commentaire: texte, auteur_commentaire: auteur });
    return {
      0: comment(48086, "Bon accueil, [color=red]à refaire[/color] un jour.", "Pseudo Inventé", "2026-08-12"),
      1: comment(48087, "Message sans auteur indiqué.", "", "2026-08-02"),
      2: comment(48088, "Texte long inventé. ".repeat(20).trim(), "Quelqu'un", "2025-07-03"),
      copyright: "Données inventées.",
    };
  }
  if (url.pathname === "/api/point") {
    return {
      features: [hut(1, "Gîte Imaginaire", "gîte d'étape", 9.6, 46.005, {
        coord: { alt: 2100 }, places: { valeur: 12 }, etat: { valeur: closed ? "Fermée" : "" }, date: { derniere_modif: "2025-06-11 10:39:16+02" },
        proprio: { nom: "Propriétaires", valeur: "Commune fictive" }, acces: { nom: "Accès", valeur: "Par le sentier fictif <b>sans balisage</b>." },
        info_comp: { eau: { nom: "Eau à moins de 100m", valeur: "Non" } },
      })],
    };
  }
  const [west, south, east, north] = url.searchParams.get("bbox")!.split(",").map(Number);
  const [x, y] = [(west + east) / 2, (south + north) / 2];
  return {
    features: [
      hut(1, "Gîte Imaginaire", "gîte d'étape", x, y + 0.005, { coord: { alt: 2100 }, places: { valeur: 12 }, etat: { valeur: closed ? "Fermée" : "" } }),
      hut(2, "Cabane Inventée", "cabane non gardée", x + 0.003, y, { coord: {}, places: { valeur: 0 }, etat: { valeur: "Fermée" } }),
      hut(3, "Abri Trop Loin", "abri naturel", x + 1, y, {}),
    ],
  };
}

/** Objet OpenStreetMap inventé, posé sur le point demandé ; seul le « Gîte Imaginaire » en a un. */
function osmHutBody(query: string) {
  const [, lat, lon] = /around:\d+,([\d.]+),([\d.]+)\)/.exec(query)!.map(Number);
  return {
    elements: [{
      type: "node", id: 4242, lat, lon, timestamp: "2024-05-03T08:00:00Z",
      tags: { tourism: "alpine_hut", name: "Gîte Imaginaire", opening_hours: "Jun 15-Sep 20", reservation: "required", website: "https://gite.example/", "reservation:website": "https://reservation.example/gite" },
    }],
  };
}

/** Deux images passées, à la forme de RainViewer : hôte vérifié le 14/12/2026, seul accepté par `parseRainviewer`. */
function rainviewerBody() {
  const now = Math.floor(Date.now() / 600_000) * 600;
  return { host: "https://tilecache.rainviewer.com", radar: { past: [{ time: now - 600, path: "/v2/radar/1" }, { time: now, path: "/v2/radar/2" }], nowcast: [] } };
}

/** Webcams inventées, à la forme relayée par AlpiSafe : une image récente, une vieille de deux jours. */
function webcamsBody(empty: boolean) {
  const cam = (id: number, title: string, lat: number, age: number) => ({
    id, title, place: "Ville Fictive", lat, lng: 6.55, image: `https://imgproxy.windy.com/fictive/${id}.png`, page: `https://www.windy.com/webcams/${id}`, updatedAt: Date.now() - age,
  });
  const webcams = empty ? [] : [cam(2, "Webcam Ancienne Fictive", 45.60, 48 * 3_600_000), cam(1, "Webcam Fictive", 45.56, 10 * 60_000)];
  return { status: "ok", webcams, total: webcams.length, receivedAt: Date.now() };
}

/**
 * Réponses enregistrées de camptocamp (autour du Col du Lautaret), lues par les vrais lecteurs du domaine comme le
 * ferait le relais du serveur. Un itinéraire sans fiche enregistrée reprend sa ligne de la liste : il n'a pas de tracé
 * et sa date reste inconnue.
 */
/** Points de passage inventés au milieu de la zone demandée au relais. */
function c2cWaypointBody(url: URL) {
  const id = url.searchParams.get("point");
  if (id !== null) {
    return { status: "ok", point: {
      id: Number(id), type: "hut", name: "Refuge Camptocamp Inventé", lat: 45.55, lng: 6.55, altitude: 2100, capacity: 40, capacityStaffed: null,
      custodianship: "key_needed", unstaffed: { matress: true, blanket: false, gas: null, heating: null }, phone: null, url: null,
      elevationMin: null, publicTransport: null, snowClearance: null, liftAccess: null, parkingFee: null, modified: "2025-03-02", authors: ["Autrice Inventée"], textLang: "fr",
      texts: [{ key: "access", text: "Par le sentier inventé." }],
    } };
  }
  const [west, south, east, north] = url.searchParams.get("points")!.split(",").map(Number);
  return { status: "ok", truncated: false, points: [{ id: 301, type: "hut", name: "Refuge Camptocamp Inventé", lat: (south + north) / 2, lng: (west + east) / 2, altitude: 2100 }] };
}

function c2cBody(url: URL) {
  const id = url.searchParams.get("id");
  if (id === null) return { status: "ok", routes: parseC2cList(routeFixture("c2c-liste"), (url.searchParams.get("activity") ?? "") as ActivityId | "") };
  const route = routeFixture("c2c-itineraire") as { document_id: number };
  if (route.document_id === Number(id)) return { status: "ok", route: parseC2cRoute(route, routeFixture("c2c-historique")) };
  const listed = (routeFixture("c2c-liste") as { documents: Array<{ document_id: number }> }).documents.find((d) => d.document_id === Number(id));
  return listed ? { status: "ok", route: parseC2cRoute(listed, null) } : { status: "failed" };
}

/** Vingt-cinq arrêts inventés, assez espacés pour n'être jamais réunis. */
const manyStops = () => Array.from({ length: 25 }, (_, i) => ({ type: "node", id: 921000000 + i, lat: 45.05 + i * 0.003, lon: 6.4, tags: { highway: "bus_stop", name: `Arrêt fictif ${i}` } }));

/** Réponses enregistrées d'Overpass, rendues par le relais `/api/osm` : la liste, ou la relation du GR 54 ; toute autre relation est introuvable. */
function overpassBody(query: string) {
  if (query.includes("alpine_hut")) return osmHutBody(query);
  if (query.includes('"highway"="bus_stop"')) return JSON.parse(readFileSync(fixture("parkings/overpass-arrets.json"), "utf8"));
  if (query.includes('"amenity"="parking"')) return JSON.parse(readFileSync(fixture("parkings/overpass-parkings.json"), "utf8"));
  if (query.includes("winter_sports")) return JSON.parse(readFileSync(fixture("ski/overpass-domaines.json"), "utf8"));
  if (!query.includes("relation(")) return routeFixture("overpass-liste");
  return query.includes("relation(2909096)") ? routeFixture("overpass-relation") : { elements: [] };
}

/** Tous les fournisseurs sont simulés : les tests ne dépendent d'aucun service ni de la connexion. */
export const test = base.extend<{ network: Network; csp: string[] }>({
  /** Une demande ou un script refusé par la politique de sécurité (CSP) fait échouer le parcours, où qu'il soit. */
  csp: [
    async ({ context }, use) => {
      const refused: string[] = [];
      context.on("console", (message) => {
        if (/Content Security Policy|Content-Security-Policy/i.test(message.text())) refused.push(message.text());
      });
      await context.exposeBinding("__cspRefused", (_source, text: string) => void refused.push(text));
      await context.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (event) =>
          (window as unknown as { __cspRefused: (text: string) => void }).__cspRefused(`${event.violatedDirective} ${event.blockedURI}`));
      });
      await use(refused);
      expect(refused, "refus de la politique de sécurité").toEqual([]);
    },
    { auto: true },
  ],
  network: [
    async ({ context, baseURL }, use) => {
      const network: Network = { requests: [], down: new Set(), unexpected: [] };
      await context.route("**/*", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        network.requests.push({ method: request.method(), url: request.url() });
        if (url.origin === new URL(baseURL!).origin) {
          // Les relais du serveur sont simulés ici : les parcours ne sollicitent jamais le SLF, Windy ni camptocamp.
          if (url.pathname === "/data/cols/cols-osm.json") {
            const file = buildCols([JSON.parse(readFileSync(fixture("routes-et-cols/osm-cols-furka.json"), "utf8"))], { arcs: [], zones: {} }, "2026-12-28");
            return network.down.has("cols-file") ? route.fulfill({ status: 500, body: "" }) : route.fulfill({ json: file });
          }
          if (url.pathname === "/api/routes/navarre") {
            const file = parseNavarre(readFileSync(fixture("routes-et-cols/navarre.csv"), "utf8"));
            return network.down.has("navarre") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: { status: "ok", ...file, readAt: Date.now() } });
          }
          if (url.pathname === "/api/routes/bison") {
            return network.down.has("bison") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: bisonBody(network.down) });
          }
          // Sentiers officiels : aucune zone des parcours n'en attend, sauf ceux qui remplacent ce simulacre.
          if (url.pathname === "/api/itineraires/officiels") return route.fulfill({ json: { status: "ok", routes: [] } });
          if (url.pathname === "/api/webcams") {
            return network.down.has("webcams") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: webcamsBody(network.down.has("webcams-empty")) });
          }
          if (url.pathname === "/api/itineraires/c2c") {
            const body = url.searchParams.has("points") || url.searchParams.has("point") ? c2cWaypointBody : c2cBody;
            return network.down.has("c2c") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: body(url) });
          }
          if (url.pathname === "/api/osm") {
            if (network.down.has("osm")) return route.abort();
            if (network.down.has("osm-busy")) return route.fulfill({ status: 429, json: { status: "busy" } });
            const asked = overpassRequest(url.searchParams);
            if (asked?.kind === "stops" && network.down.has("stops-many")) return route.fulfill({ json: { status: "ok", data: { elements: manyStops() } } });
            if (asked?.kind === "stops" && network.down.has("stops-empty")) return route.fulfill({ json: { status: "ok", data: { elements: [] } } });
            return asked ? route.fulfill({ json: { status: "ok", data: overpassBody(overpassQuery(asked)) } }) : route.fulfill({ status: 400, json: { status: "failed" } });
          }
          if (url.pathname === "/api/neige/at") {
            return network.down.has("snow") || network.down.has("snow-at") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: tyrolBody() });
          }
          if (url.pathname === "/api/neige/at-geosphere") {
            return network.down.has("snow") || network.down.has("geosphere") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: alpineBody("geosphere") });
          }
          if (url.pathname === "/api/neige/it-bz") {
            return network.down.has("snow") || network.down.has("bolzano") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: alpineBody("bolzano") });
          }
          if (url.pathname === "/api/neige/it-pie") {
            return network.down.has("snow") || network.down.has("piemonte") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: alpineBody("piemonte") });
          }
          if (url.pathname === "/api/neige/it-tn") {
            return network.down.has("snow") || network.down.has("trentino") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: alpineBody("trentino") });
          }
          if (url.pathname === "/api/neige/fr") {
            return network.down.has("snow") || network.down.has("snow-fr") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: nivoBody() });
          }
          if (url.pathname === "/api/neige/ch/releves") {
            return network.down.has("snow") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: plotsBody() });
          }
          if (url.pathname === "/api/neige/ch") {
            return network.down.has("snow") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: snowBody(url) });
          }
          if (url.pathname === "/api/vigilance/fr") {
            return route.fulfill({ json: { status: "ok", warnings: [], updatedAt: Date.now(), readAt: Date.now() } });
          }
          if (url.pathname === "/api/sources/etat") {
            return network.down.has("sources") ? route.fulfill({ status: 500, body: "" }) : route.fulfill({ json: healthBody(network.down) });
          }
          if (url.pathname === "/api/avalanche/fr") {
            return network.down.has("bra") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: braBody(url, network.down) });
          }
          if (url.pathname === "/api/avalanche/observations") {
            return network.down.has("incidents") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: incidentsBody(url.searchParams.get("region")!) });
          }
          if (url.pathname === "/api/avalanche/it" || url.pathname === "/api/avalanche/aran") {
            return network.down.has("italie-aran") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: { status: "ok", receivedAt: Date.now(), bulletins: [] } });
          }
          if (url.pathname === "/api/avalanche/euregio") {
            return network.down.has("euregio") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: euregioBody(network.down.has("euregio-expired")) });
          }
          if (url.pathname !== "/api/avalanche/ch") return route.continue();
          return network.down.has("avalanche") ? route.fulfill({ status: 502, json: { status: "failed" } }) : route.fulfill({ json: bulletinBody(network.down.has("avalanche-expired")) });
        }
        const headers = { "access-control-allow-origin": "*" };
        if (url.hostname === "data.geo.admin.ch") {
          return network.down.has("meteoswiss") ? route.fulfill({ headers, status: 404, body: "" }) : route.fulfill({ headers, body: meteoSwissCsv(url), contentType: "text/csv" });
        }
        if (url.hostname === "tiles.openfreemap.org") {
          if (url.pathname === "/planet") {
            return route.fulfill({ headers, json: { tilejson: "3.0.0", tiles: ["https://tiles.openfreemap.org/planet/test/{z}/{x}/{y}.pbf"], maxzoom: 14, attribution: OPENFREEMAP_CREDIT } });
          }
          return route.fulfill({ headers, body: Buffer.alloc(0), contentType: "application/x-protobuf" });
        }
        if (url.hostname === "tourism.api.opendatahub.com") {
          return network.down.has("roads-bolzano") ? route.fulfill({ headers, status: 500, body: "" }) : route.fulfill({ headers, json: announcementsBody() });
        }
        if (url.hostname === "data.geopf.fr" && url.pathname === "/wfs/ows") {
          return network.down.has("ign-wfs") ? route.fulfill({ headers, status: 500, body: "" }) : route.fulfill({ headers, json: closuresBody(network.down) });
        }
        const geocoding = url.hostname === "data.geopf.fr" && url.pathname.startsWith("/geocodage");
        if (geocoding || url.hostname === "photon.komoot.io") {
          if (network.down.has("search")) return route.abort();
          const pyrenees = url.searchParams.get("depcode")?.startsWith("09") || url.searchParams.get("bbox")?.startsWith("-1.9");
          if (pyrenees && network.down.has("search-pyrenees")) return route.abort();
          if (network.down.has("search-busy")) return route.fulfill({ headers, status: 429, json: {} });
          const found = url.searchParams.get("q")?.startsWith("rien") ? [] : geocoding ? IGN_PLACES : OSM_PLACES;
          return route.fulfill({ headers, json: { type: "FeatureCollection", features: found } });
        }
        if (url.hostname === "imgproxy.windy.com") return route.fulfill({ headers, body: ignTile, contentType: "image/png" });
        if (url.hostname === "www.refuges.info") {
          if (network.down.has("refuges")) return route.abort();
          if (network.down.has("refuges-comments") && url.pathname === "/api/commentaires") return route.abort();
          return route.fulfill({ headers, json: network.down.has("refuges-empty") ? { features: [] } : hutsBody(url, network.down.has("refuges-closed")) });
        }
        if (url.hostname === "ensemble-api.open-meteo.com") {
          if (network.down.has("weather-busy")) return route.fulfill({ headers, status: 429, json: { error: true, reason: "Fictif" } });
          if (url.pathname.endsWith("/meta.json")) {
            const run = Math.floor(Date.now() / 3_600_000) * 3600 - 6 * 3600;
            return route.fulfill({ headers, json: { last_run_initialisation_time: run, last_run_availability_time: run + 12_000 } });
          }
          if (network.down.has("weather-outside")) return route.fulfill({ headers, status: 400, json: { error: true, reason: "No data is available for this location" } });
          const snow = url.searchParams.get("hourly") === "snowfall";
          return route.fulfill({ headers, json: snow ? scenarioSnowBody(url.searchParams.get("models")!) : ensembleBody() });
        }
        if (url.hostname === "api.open-meteo.com") {
          if (network.down.has("weather")) return route.abort();
          if (network.down.has("weather-busy")) return route.fulfill({ headers, status: 429, json: { error: true, reason: "Fictif" } });
          if (url.pathname.endsWith("/meta.json")) {
            const run = Math.floor(Date.now() / 3_600_000) * 3600 - 3 * 3600;
            return route.fulfill({ headers, json: { last_run_initialisation_time: run, last_run_availability_time: run + 5400 } });
          }
          // Les quatorze jours passés ; `past_days=1` accompagne les étages de la préparation.
          if (Number(url.searchParams.get("past_days")) > 1 && url.searchParams.get("latitude")?.includes(",")) return route.fulfill({ headers, json: pastBody(url) });
          // Étages d'altitude : plusieurs lieux, donc plusieurs latitudes séparées par une virgule.
          if (url.searchParams.get("latitude")?.includes(",")) return route.fulfill({ headers, json: levelsBody(url) });
          // Neige au sol d'un seul lieu : un objet, comme le service, et non une liste.
          if (url.searchParams.get("hourly")?.includes("snow_depth")) {
            const [body] = levelsBody(url);
            const depth = network.down.has("snow-model-empty") ? null : network.down.has("snow-model-zero") ? 0 : body.hourly.snow_depth[0];
            return route.fulfill({ headers, json: { ...body, hourly: { ...body.hourly, snow_depth: body.hourly.time.map(() => depth) } } });
          }
          if (/cloud_cover_low|hPa/.test(url.searchParams.get("hourly") ?? "")) {
            if (network.down.has("weather-outside")) return route.fulfill({ headers, status: 400, json: { error: true, reason: "No data is available for this location" } });
            return route.fulfill({ headers, json: aloftBody(url) });
          }
          // Comparaison de modèles : plusieurs identifiants séparés par une virgule, jamais pour la prévision d'un point.
          if (url.searchParams.get("models")?.includes("meteofrance_arome_france_hd")) return route.fulfill({ headers, json: fineBody(url) });
          if (url.searchParams.get("models")?.includes(",")) return route.fulfill({ headers, json: compareBody() });
          return route.fulfill({ headers, json: network.down.has("weather-no-elevation") ? { ...forecastBody(), elevation: undefined } : forecastBody() });
        }
        if (url.hostname === "data.geopf.fr" && url.searchParams.get("LAYER")?.includes("SLOPES")) {
          return network.down.has("slopes") ? route.abort() : route.fulfill({ headers, body: ignTile, contentType: "image/png" });
        }
        if (url.hostname === "data.geopf.fr") {
          const layer = url.searchParams.get("LAYER") ?? "";
          const overlay = layer.startsWith("TRACES") ? "traces" : layer.startsWith("IGNF_LIDAR") ? "lidar" : layer.startsWith("ORTHOIMAGERY") ? "photo" : null;
          if (overlay) return network.down.has(overlay) ? route.abort() : route.fulfill({ headers, body: ignTile, contentType: "image/png" });
          return network.down.has("ign") ? route.abort() : route.fulfill({ headers, body: ignTile, contentType: "image/png" });
        }
        // La Suisse à pied et les fermetures : vides par défaut, les parcours qui les montrent simulent leurs réponses.
        if (url.hostname === "api3.geo.admin.ch" && url.searchParams.get("layers")?.startsWith("all:ch.astra.wanderland")) return route.fulfill({ headers, json: { results: [] } });
        if (url.hostname === "wmts.geo.admin.ch") {
          const down = url.pathname.includes("swisstopo-karto") ? "swiss-routes" : "swisstopo";
          return network.down.has(down) ? route.abort() : route.fulfill({ headers, body: ignTile, contentType: "image/png" });
        }
        if (url.hostname === "tiles.mapterhorn.com") {
          return network.down.has("terrain") ? route.abort() : route.fulfill({ headers, body: demTile, contentType: "image/webp" });
        }
        if (url.hostname === "maps.dwd.de") {
          return network.down.has("dwd") ? route.abort() : route.fulfill({ headers, body: ignTile, contentType: "image/png" });
        }
        if (url.hostname === "view.eumetsat.int") {
          return network.down.has("eumetsat") ? route.abort() : route.fulfill({ headers, body: eumetviewTile, contentType: "image/jpeg" });
        }
        if (url.hostname === "gibs.earthdata.nasa.gov") {
          return network.down.has("gibs") ? route.abort() : route.fulfill({ headers, body: ignTile, contentType: "image/png" });
        }
        if (url.hostname === "api.rainviewer.com") {
          return network.down.has("rainviewer") ? route.abort() : route.fulfill({ headers, json: rainviewerBody() });
        }
        if (url.hostname === "tilecache.rainviewer.com") {
          return network.down.has("rainviewer") ? route.abort() : route.fulfill({ headers, body: ignTile, contentType: "image/png" });
        }
        network.unexpected.push(request.url());
        return route.abort();
      });
      await use(network);
    },
    { auto: true },
  ],
});

export { expect };

export const explorer = (page: Page) => page.locator(".explorer");
export const center = (page: Page) => page.getByTestId("map-center");

export async function readCenter(page: Page) {
  const [lat, lng, zoom] = ((await center(page).textContent())!.match(/-?\d+\.\d+/g) ?? []).map(Number);
  return { lat, lng, zoom };
}

/** Même cadrage à une dizaine de mètres près : le relief 3D réajuste le centre de quelques mètres. */
export async function expectSameFraming(page: Page, before: { lat: number; lng: number; zoom: number }) {
  await expect.poll(async () => {
    const now = await readCenter(page);
    return Math.abs(now.lat - before.lat) < 0.0005 && Math.abs(now.lng - before.lng) < 0.0005 && Math.abs(now.zoom - before.zoom) < 0.15 ? "identique" : JSON.stringify(now);
  }).toBe("identique");
}

export async function openMap(page: Page) {
  await page.goto("/fr/carte/outils");
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
}

export async function importTrack(page: Page, name: string) {
  await page.locator('input[type="file"]').first().setInputFiles(fixture(name));
}

/** Les boutons radio recouvrent leur libellé : cocher le bouton revient à toucher l'option à l'écran. */
export async function choose(page: Page, group: string, label: string) {
  await openViewMenu(page);
  await page.getByRole("group", { name: group }).getByRole("radio", { name: label }).check();
}

/**
 * Carte petite (fenêtre, téléphone avec le panneau ouvert) : fond et 2D/3D sont dans le menu « Vue ». Sans effet sur une grande carte.
 * Regarde l'écran tel qu'il est : après un geste qui change la taille de la carte (trace importée sur téléphone), attendre d'abord son effet.
 */
export async function openViewMenu(page: Page) {
  const button = page.getByRole("button", { name: "Options de carte" });
  if ((await button.count()) && (await button.getAttribute("aria-expanded")) === "false") await button.click();
}

/** Le bouton (i) d'une info secondaire : `label` est le sujet de l'info, comme dans son nom accessible. */
/** Le bulletin d'avalanche choisit sa source d'après le point ; ce choix manuel sert à en prendre une autre que celle proposée. */
export const SOURCES = { slf: "Suisse et Liechtenstein (SLF)", euregio: "Tyrol, Haut-Adige, Trentin, Carinthie (Euregio)", france: "France (Météo-France) — BERA" };
export const chooseSource = (page: Page, source: keyof typeof SOURCES) => page.getByLabel("Source du bulletin").selectOption({ label: SOURCES[source] });

export const info = (scope: Page | Locator, label = "Ce qui part") => scope.getByRole("button", { name: `${label} : plus d’infos` });

/** Vrai si le centre de l'élément n'est recouvert par rien d'autre. */
export const isUncovered = (locator: Locator) =>
  locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return !!hit && (element === hit || element.contains(hit));
  });

/** Milieu de la partie de carte que ni l'en-tête ni le panneau ne recouvrent. */
export const visibleCenter = (page: Page) =>
  page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const map = box(".map-area");
    const header = box(".site-header");
    const panel = box(".panel");
    // Fenêtre de carte : seule sa barre de titre la couvre, le panneau est dessous.
    const bar = document.querySelector(".map-window-bar")?.getBoundingClientRect();
    const sheet = !bar && panel.width >= map.width * 0.9;
    const left = bar || sheet ? map.left : Math.max(map.left, panel.right);
    const bottom = sheet ? panel.top : map.bottom;
    return { x: (left + map.right) / 2, y: ((bar ? bar.bottom : header.bottom) + bottom) / 2 };
  });

/**
 * Milieu de la bande libre où une trace est cadrée : la partie visible, moins ce qui est posé sur la carte
 * (commandes, échelle, sources, centre). Mesuré ici sans reprendre le code de l'application.
 */
export const freeCenter = (page: Page) =>
  page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const map = box(".map-area");
    const header = box(".site-header");
    const panel = box(".panel");
    const bar = document.querySelector(".map-window-bar")?.getBoundingClientRect();
    const sheet = !bar && panel.width >= map.width * 0.9;
    const area = { left: bar || sheet ? map.left : Math.max(map.left, panel.right), top: bar ? bar.bottom : header.bottom, right: map.right, bottom: sheet ? panel.top : map.bottom };
    const chrome = [...document.querySelectorAll(".overlay-top > *, .overlay-status > *, .overlay-camera, .overlay-center, .overlay-panel-toggle, .maplibregl-ctrl-bottom-left, .maplibregl-ctrl-bottom-right")]
      .map((element) => element.getBoundingClientRect())
      .filter((b) => b.width > 0 && b.height > 0 && b.left < area.right && b.right > area.left && b.top < area.bottom && b.bottom > area.top);
    const free = { ...area };
    for (const b of chrome) {
      if (b.height > b.width * 1.5) {
        if (b.left + b.width / 2 > (area.left + area.right) / 2) free.right = Math.min(free.right, b.left);
        else free.left = Math.max(free.left, b.right);
      } else if (b.top + b.height / 2 < (area.top + area.bottom) / 2) free.top = Math.max(free.top, b.bottom);
      else free.bottom = Math.min(free.bottom, b.top);
    }
    return { x: (free.left + free.right) / 2, y: (free.top + free.bottom) / 2, free };
  });

/**
 * Passe la souris (ou le doigt) au milieu de la bande libre jusqu'à ce que la trace de `ligne-fictive.gpx`
 * réponde. On attend d'abord que la caméra soit posée : un appui pendant son déplacement l'arrêterait en route.
 */
export async function pointAtVisibleCenter(page: Page, touch = false) {
  await expect(center(page)).not.toContainText("45.5500, 6.5500", { timeout: 30_000 });
  let last = "";
  await expect.poll(async () => {
    const now = (await center(page).textContent()) ?? "";
    const settled = now === last;
    last = now;
    return settled;
  }, { intervals: [600], timeout: 30_000 }).toBe(true);
  await expect(async () => {
    const { x, y } = await freeCenter(page);
    if (touch) await page.touchscreen.tap(x, y);
    else {
      await page.mouse.move(x, y - 40);
      await page.mouse.move(x, y, { steps: 4 });
    }
    await expect(page.getByTestId("profile-readout")).toContainText("altitude", { timeout: 800 });
  }).toPass({ timeout: 15_000 });
}

/** Décalage de la page : la carte doit rester en place, seul le panneau défile. */
export const shift = (page: Page) =>
  page.evaluate(() => {
    const explorer = document.querySelector(".explorer")!;
    return { explorer: explorer.scrollTop, extra: explorer.scrollHeight - explorer.clientHeight, window: window.scrollY };
  });

/** Ouvre une étape de « Préparer » : Objectif, Conditions, Itinéraire, Équipe ou Fiche. */
export const goToStep = (page: Page, label: string) =>
  page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("button", { name: new RegExp(`^${label}`) }).click();

/**
 * Attend que les transitions et animations finies soient terminées : le contraste se mesure sur l'état posé,
 * pas sur une couleur en cours de fondu. Les animations sans fin sont ignorées.
 */
export const settled = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity));

/** Ouvre une ligne repliée du panneau ; sans effet si elle l'est déjà. */
export async function openFold(page: Page, name: string) {
  const toggle = page.locator(".fold-toggle").filter({ has: page.getByText(name, { exact: true }) });
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
}

/** « Lieux et couches » (l'ancien onglet Explorer), ouvert depuis la carte. */
export async function openExplorer(page: Page) {
  // isVisible ne patiente pas : après un rechargement, l'adresse rouvre le panneau une fois la page prête.
  await expect(explorer(page)).toHaveAttribute("data-map-status", /ready|no-webgl/, { timeout: 30_000 });
  if (await page.getByRole("heading", { name: "Lieux et couches autour du centre" }).isVisible()) return;
  // Carte à côté (ordinateur) : le bouton est sur la carte ; le lien du panneau y est masqué.
  const below = page.getByRole("button", { name: "Refuges, parkings, webcams et couches de la carte" });
  if (await below.isVisible()) return below.click();
  const onMap = page.getByRole("button", { name: "Lieux et couches", exact: true });
  if (await onMap.isVisible()) return onMap.click();
  // Téléphone, hors de « Sortie » : le lien est en bas de « Sortie ».
  await page.getByRole("tab", { name: "Sortie" }).click();
  await below.click();
}
export const explorerShown = async (page: Page) => {
  await expect(page.getByRole("heading", { name: "Lieux et couches autour du centre" })).toBeVisible();
  // Le titre s'affiche avant les blocs, chargés à la demande : on attend aussi qu'ils soient là.
  await expect(page.locator(".explore-views")).toBeVisible();
};

/**
 * « Rechercher dans cette zone » : une action de la carte, proposée seulement après un changement de cadrage.
 * Un cran de zoom suffit ; le centre, donc la zone de 10 km, ne bouge pas.
 */
export async function searchZone(page: Page) {
  const zone = page.getByRole("button", { name: "Rechercher dans cette zone" });
  if (!(await zone.isVisible())) {
    // Téléphone, panneau en grand : il couvre la carte, « Voir la carte » la découvre.
    const phone = (page.viewportSize()?.width ?? 1280) < 768;
    if (phone && (await page.locator(".explorer").getAttribute("data-sheet")) === "full") await page.getByRole("button", { name: "Voir la carte" }).click();
    await page.getByRole("button", { name: "Zoomer", exact: true }).click();
  }
  await zone.click();
}

/** « Lieux et couches », vue « Couches », avec les groupes demandés dépliés. */
export async function openLayers(page: Page, ...groups: string[]) {
  await openExplorer(page);
  await page.getByRole("button", { name: /^Couches · \d+$/ }).click();
  for (const group of groups) await openFold(page, group);
}

/** « Lieux et couches », vue « Chercher », avec les lignes demandées dépliées. */
export async function openSearch(page: Page, ...sections: string[]) {
  await openExplorer(page);
  await page.getByRole("button", { name: "Chercher", exact: true }).and(page.locator("[aria-pressed]")).click();
  for (const section of sections) await openFold(page, section);
}

/** Vue de tout l'arc alpin (46,0 N / 9,6 E, zoom 5,6) : là où sont posés les relevés enregistrés et les points fictifs de l'ancienne vue de départ, ou une vue hors de France. */
export async function seeWholeArc(page: Page) {
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: "Voir tout l’arc alpin" }).click();
  await expect(center(page)).toContainText("46.0000, 9.6000");
}

/** Ferme le menu « Vue » s'il est ouvert (Échap), pour que ses lignes ne recouvrent pas les messages de la carte. */
export async function closeViewMenu(page: Page) {
  const button = page.getByRole("button", { name: "Options de carte" });
  if ((await button.count()) && (await button.getAttribute("aria-expanded")) === "true") await button.press("Escape");
}

/** Une trace camptocamp jointe, avec les contributeurs lus, ou sans (sortie gardée avant qu'ils le soient). */
export const c2cTrace = (names: string[], grade = "PD") => {
  const origin = 'source="c2c" id="1" name="Course fictive" pageUrl="https://www.camptocamp.org/routes/1" licenceName="CC-BY-SA-3.0" licenceUrl="https://creativecommons.org/licenses/by-sa/3.0/" attributionUrl="https://www.camptocamp.org/routes/history/1/fr" modified="2025-10-02" copied="2026-12-20" cut="false" gaps="false"';
  const body = `${grade && `<alpisafe:grade scale="cotation globale" value="${grade}"/>`}${names.map((name) => `<alpisafe:contributor name="${name}"/>`).join("")}`;
  return { fileName: "c.gpx", demo: false, text: `<gpx version="1.1" creator="AlpiSafe" xmlns:alpisafe="https://alpisafe.fr/gpx/1"><metadata><link href="https://www.camptocamp.org/routes/1"/><extensions><alpisafe:origin ${origin}>${body}</alpisafe:origin></extensions></metadata><trk><trkseg><trkpt lat="45.1" lon="6.2"/><trkpt lat="45.2" lon="6.3"/></trkseg></trk></gpx>` };
};

export const osmTrace = () => {
  const relation = "https://www.openstreetmap.org/relation/42";
  const licence = "https://opendatacommons.org/licenses/odbl/1-0/";
  const origin = `source="osm" id="42" name="Sentier fictif" pageUrl="${relation}" licenceName="ODbL" licenceUrl="${licence}" attributionUrl="${relation}" modified="2020-10-02" copied="2026-12-20" cut="false" gaps="false"`;
  const text = `<gpx version="1.1" creator="AlpiSafe" xmlns:alpisafe="https://alpisafe.fr/gpx/1"><metadata><link href="${relation}"/><extensions><alpisafe:origin ${origin}><alpisafe:grade scale="sac_scale" value="mountain_hiking"/></alpisafe:origin></extensions></metadata><trk><trkseg><trkpt lat="45.1" lon="6.2"/><trkpt lat="45.2" lon="6.3"/></trkseg></trk></gpx>`;
  return { relation, licence, track: { fileName: "s.gpx", demo: false, text } };
};
