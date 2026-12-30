/**
 * Domaines skiables et pistes de ski alpin d'OpenStreetMap, lus par Overpass, seulement à la demande. ODbL.
 * Dessinés par des contributeurs : ni ouverture, ni enneigement, ni damage. La difficulté des pistes
 * n'est pas reprise : ses couleurs se liraient comme un état des conditions.
 */
import type { Bbox } from "@/shared/geo/geo";
import { number, object, text } from "@/shared/validation/read";

/** [longitude, latitude], comme en GeoJSON. */
export type LngLat = [number, number];
import { haversineM } from "@/shared/trace/stats";

/** `modified` : jour de la dernière modification de l'élément dans OSM (AAAA-MM-JJ), `null` si Overpass ne le donne pas. */
export type SkiArea = { id: number; type: "way" | "relation" | "node"; name: string | null; center: { lat: number; lng: number }; distanceKm: number; modified: string | null };
/** `…Capped` : le plafond de la requête est atteint, il peut en manquer. */
export type SkiAnswer = { areas: SkiArea[]; pistes: LngLat[][]; areasCapped: boolean; pistesCapped: boolean };

export const MAX_AREAS = 40;
export const MAX_PISTES = 800;

/** À une dizaine de mètres, comme pour les parkings : le point exact ne part pas. */
export const skiPoint = ({ lat, lng }: { lat: number; lng: number }) => ({ lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) });

export function pistesBounds(pistes: LngLat[][]): [LngLat, LngLat] | null {
  const points = pistes.flat();
  if (!points.length) return null;
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
}

const round = (degrees: number) => Number(degrees.toFixed(5));
const overpassBox = ([west, south, east, north]: Bbox) => [south, west, north, east].map(round).join(",");

/** Jour de modification seulement : ni auteur, ni identifiant de contributeur ne sont demandés ni gardés. */
const day = (element: Record<string, unknown>) => {
  const value = text(element.timestamp).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
};

/**
 * Les domaines (leur centre seulement), puis les pistes de ski alpin avec leur tracé.
 * Overpass ne rend qu'un mode de géométrie par sortie : « center bb » perd le centre (relevé le 11/12/2026).
 */
export const skiQuery = (area: Bbox) =>
  `[out:json][timeout:25];nwr["landuse"="winter_sports"](${overpassBox(area)});out tags center meta ${MAX_AREAS};way["piste:type"="downhill"](${overpassBox(area)});out geom ${MAX_PISTES};`;

/** `null` : réponse illisible, à ne pas confondre avec une zone sans domaine. */
export function parseSkiAnswer(json: unknown, center: { lat: number; lng: number }): SkiAnswer | null {
  const elements = object(json).elements;
  if (!Array.isArray(elements)) return null;
  const areas: SkiArea[] = [];
  const pistes: LngLat[][] = [];
  let areasReceived = 0;
  let pistesReceived = 0;
  for (const item of elements) {
    const element = object(item);
    const tags = object(element.tags);
    if (text(tags.landuse) === "winter_sports") areasReceived += 1;
    else if (text(tags["piste:type"]) === "downhill") pistesReceived += 1;
    const id = number(element.id);
    const type = element.type;
    if (id === null || (type !== "way" && type !== "relation" && type !== "node")) continue;
    if (text(tags.landuse) === "winter_sports") {
      const c = object(element.center);
      const lat = number(c.lat) ?? number(element.lat);
      const lng = number(c.lon) ?? number(element.lon);
      if (lat === null || lng === null) continue;
      const distanceKm = haversineM({ lat, lon: lng }, { lat: center.lat, lon: center.lng }) / 1000;
      areas.push({ id, type, name: text(tags.name) || null, center: { lat, lng }, distanceKm, modified: day(element) });
    } else if (text(tags["piste:type"]) === "downhill" && Array.isArray(element.geometry)) {
      const line = element.geometry
        .map((point) => object(point))
        .map((point) => [number(point.lon), number(point.lat)])
        .filter((p): p is LngLat => p[0] !== null && p[1] !== null);
      if (line.length > 1) pistes.push(line);
    }
  }
  areas.sort((a, b) => a.distanceKm - b.distanceKm);
  return { areas, pistes, areasCapped: areasReceived >= MAX_AREAS, pistesCapped: pistesReceived >= MAX_PISTES };
}
