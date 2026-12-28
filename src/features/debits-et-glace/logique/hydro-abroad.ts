/**
 * Lecture des stations de Suisse (OFEV sur LINDAS), d'Autriche (pegel_aktuell) et de la province de Bolzano, ramenées aux
 * unités de la France : débit en litres par seconde, niveau en millimètres. Conditions : `docs/sources-et-licences.md`.
 */
import { describeReading, HYDRO_EXPIRED_SECONDS, nearestStations, type AbroadStation, type HydroReading, type HydroStationReading } from "./hydro";
import { CH_CUBIC_METRES_PER_SECOND, CH_LITRES_PER_SECOND } from "./units-ch";
import { number, record, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const seconds = (value: unknown) => (typeof value === "string" ? Date.parse(value) / 1000 : NaN);
/** m³/s en l/s, et cm en mm ; arrondi pour effacer les restes du calcul en virgule flottante. */
const times = (factor: number, value: number) => Math.round(value * factor * 1000) / 1000;

/**
 * Stations à 15 km au plus qui ont une mesure de moins de 48 h : au-delà, la station est tenue pour arrêtée
 * (Blatten garde sa mesure de mai 2025) et ne prend pas la place d'une autre.
 */
export function stationsAround(point: Point, stations: AbroadStation[], nowSeconds: number): HydroStationReading[] {
  const alive = (reading: HydroReading | null) => reading !== null && describeReading(reading, nowSeconds) !== "expired";
  const listed = ({ height, flow, unverified }: AbroadStation) =>
    alive(height) || alive(flow) || (unverified !== undefined && nowSeconds - unverified.measuredAt <= HYDRO_EXPIRED_SECONDS);
  return nearestStations(point, stations.filter(listed));
}

/**
 * Débit seul : le niveau publié par l'OFEV est l'altitude de la surface de l'eau, qui se lirait comme une profondeur.
 * L'unité du débit se lit station par station (`units-ch.ts`) : la forme du cube et le champ `isLiter` ne la donnent pas.
 */
export const LINDAS_QUERY = `PREFIX cube: <https://cube.link/>
PREFIX dim: <https://environment.ld.admin.ch/foen/hydro/dimension/>
PREFIX schema: <http://schema.org/>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
SELECT ?id ?name ?river ?wkt ?time ?flow WHERE {
  GRAPH <https://lindas.admin.ch/foen/hydro> {
    ?obs a cube:Observation ; dim:station ?station ; dim:measurementTime ?time ; dim:discharge ?flow .
    ?station schema:identifier ?id ; schema:name ?name ; geo:hasGeometry/geo:asWKT ?wkt .
    OPTIONAL { ?station schema:containedInPlace/schema:name ?river }
    FILTER(STRSTARTS(STR(?obs), "https://environment.ld.admin.ch/foen/hydro/river/observation/"))
  }
}`;

export function parseLindas(raw: unknown): AbroadStation[] | null {
  const rows = record(record(raw)?.results)?.bindings;
  if (!Array.isArray(rows)) return null;
  const stations = new Map<string, AbroadStation>();
  for (const entry of rows) {
    const row = record(entry);
    const value = (name: string) => text(record(row?.[name])?.value);
    const [id, label, time, flow] = [value("id"), value("name"), seconds(value("time")), Number(value("flow") ?? NaN)];
    const point = /^POINT\((-?[\d.]+) (-?[\d.]+)\)$/.exec(value("wkt") ?? "");
    if (!id || !label || !point || !Number.isFinite(time) || !Number.isFinite(flow)) continue;
    const factor = CH_CUBIC_METRES_PER_SECOND.has(id) ? 1000 : CH_LITRES_PER_SECOND.has(id) ? 1 : null;
    stations.set(id, {
      code: id, label, river: value("river"), lat: Number(point[2]), lng: Number(point[1]), height: null,
      ...(factor === null ? { flow: null, unverified: { measuredAt: time } } : { flow: { value: times(factor, flow), measuredAt: time, method: null } }),
      url: `https://www.hydrodaten.admin.ch/fr/seen-und-fluesse/stationen-und-daten/${encodeURIComponent(id)}`,
    });
  }
  return [...stations.values()];
}

/** Les liens du fichier autrichien mènent au service du Land : seuls ces domaines sont repris. */
const officialLink = (value: unknown) => {
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" && (url.hostname.endsWith(".gv.at") || url.hostname.endsWith(".vorarlberg.at")) ? url.href : null;
  } catch {
    return null;
  }
};

/**
 * `gesamtcode` : le 3e chiffre à 1 signale des valeurs de plus de 24 h. Les deux premiers (classes de crue et tendance)
 * ne sont pas repris. Les altitudes de lac (`m ü.A`) sont écartées.
 */
export function parseBmluk(raw: unknown): AbroadStation[] | null {
  const features = record(raw)?.features;
  if (!Array.isArray(features)) return null;
  return features.flatMap((entry): AbroadStation[] => {
    const feature = record(entry);
    const row = record(feature?.properties);
    const coordinates = record(feature?.geometry)?.coordinates;
    const [lng, lat] = Array.isArray(coordinates) ? coordinates.map(number) : [null, null];
    const label = text(row?.messstelle);
    const value = number(row?.wert);
    const time = seconds(row?.zeitpunkt);
    const kind = row?.parameter === "Q" && row.einheit === "m³/s" ? "flow" : row?.parameter === "W" && row.einheit === "cm" ? "height" : null;
    if (!row || !label || lat === null || lng === null || value === null || !Number.isFinite(time) || !kind) return [];
    const flaggedOld = number(row.gesamtcode) !== null && (row.gesamtcode as number) % 10 === 1;
    const reading: HydroReading = { value: times(kind === "flow" ? 1000 : 10, value), measuredAt: time, method: null, ...(flaggedOld && { flaggedOld }) };
    return [{
      code: String(row.hzbnr), label, river: text(row.gewaesser), lat, lng, height: null, flow: null, [kind]: reading,
      url: officialLink(row.internet), ...(row.hydrodienst === "Tirol" && { tyrol: true }),
    }];
  });
}

const BOLZANO_STATIONS_PAGE = "https://meteo.provincia.bz.it/it/stazioni-idrometriche";

/** Seuls les capteurs `Q` et `W` des stations de rivière (code en `PG`) : ni lacs (`SE`), ni nappes (`GW`), ni dates vides. */
export function parseBolzanoWater(stations: unknown, sensors: unknown): AbroadStation[] | null {
  const features = record(stations)?.features;
  if (!Array.isArray(features) || !Array.isArray(sensors)) return null;
  const readings = new Map<string, Pick<AbroadStation, "height" | "flow">>();
  for (const entry of sensors) {
    const row = record(entry);
    const code = text(row?.SCODE);
    const value = number(row?.VALUE);
    const time = seconds(text(row?.DATE)?.replace("CEST", "+02:00").replace("CET", "+01:00"));
    const kind = row?.TYPE === "Q" && row.UNIT === "m³/s" ? "flow" : row?.TYPE === "W" && row.UNIT === "cm" ? "height" : null;
    if (!code?.endsWith("PG") || value === null || !Number.isFinite(time) || !kind) continue;
    const found = readings.get(code) ?? { height: null, flow: null };
    found[kind] = { value: times(kind === "flow" ? 1000 : 10, value), measuredAt: time, method: null };
    readings.set(code, found);
  }
  return features.flatMap((entry) => {
    const properties = record(record(entry)?.properties);
    const code = text(properties?.SCODE);
    const found = code ? readings.get(code) : undefined;
    const lat = number(properties?.LAT);
    const lng = number(properties?.LONG);
    const italian = text(properties?.NAME_I);
    const german = text(properties?.NAME_D);
    const label = [...new Set([italian, german])].filter(Boolean).join(" / ");
    return code && found && label && lat !== null && lng !== null ? [{ code, label, river: null, lat, lng, ...found, url: BOLZANO_STATIONS_PAGE }] : [];
  });
}
