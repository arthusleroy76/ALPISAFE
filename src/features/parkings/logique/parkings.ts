/**
 * Parkings d'OpenStreetMap (ODbL), lus par Overpass à la demande. Seul ce que les contributeurs ont
 * déclaré est repris : ni places libres, ni fermeture vérifiée, ni chemin d'accès réel.
 */
import { number, object, text } from "@/shared/validation/read";
import { DEFAULT_PACE, walkingMinutes } from "@/features/preparation-sorties/logique/sortie/schedule";
import { haversineM } from "@/shared/trace/stats";

export const PARKING_RADIUS_M = 1500;

export type LatLng = { lat: number; lng: number };
/** Départ d'une trace : l'altitude du premier point, quand le fichier en porte une. */
export type Start = LatLng & { ele: number | null };

export type Parking = LatLng & {
  id: number;
  type: "node" | "way" | "relation";
  name: string | null;
  /** À vol d'oiseau, depuis le point cherché. */
  distanceM: number;
  /** Valeurs OSM telles quelles, `null` si rien n'est déclaré. */
  access: string | null;
  fee: string | null;
  capacity: string | null;
  ele: string | null;
  maxheight: string | null;
  /** `opening_hours` tel quel : jamais interprété en « ouvert maintenant ». */
  hours: string | null;
  /** Valeurs `fee:conditional`, `access:conditional`, `motor_vehicle:conditional` telles quelles. */
  conditions: Array<{ key: string; value: string }>;
  /** Jour de la dernière modification de l'objet. */
  modified: string | null;
};

/** Environ 10 m : ce qui part chez Overpass n'a pas besoin d'être plus fin. */
const round = (degrees: number) => Number(degrees.toFixed(4));
const BARRED = ["private", "no"];
/** Liste de ce qui passe : résidents, personnel, militaires, livraisons, etc. n'ont rien à proposer à un randonneur. */
const OPEN = ["yes", "public", "permissive", "customers", "permit", "destination"];

/** Valeurs multiples (« private;customers ») : une seule ouverte suffit, et toutes restent affichées. */
function isOpen(tags: Record<string, unknown>) {
  const access = text(tags.access);
  if (access && !access.split(";").some((value) => OPEN.includes(value.trim()))) return false;
  return !BARRED.includes(text(tags.motor_vehicle)) && !BARRED.includes(text(tags.motorcar));
}

const PARKING_CONDITIONS = ["fee:conditional", "access:conditional", "motor_vehicle:conditional"];
const ROAD_KEYS = ["motor_vehicle", "motorcar", "vehicle", "access"];
const NO_AT = /\bno\s*@/;

/**
 * Sans limite de nombre : Overpass couperait par identifiant et pourrait perdre le plus proche.
 * Une seule requête : les routes qui déclarent une interdiction à date voyagent avec les parkings.
 */
export const parkingQuery = ({ lat, lng }: LatLng) => {
  const around = `around:${PARKING_RADIUS_M},${round(lat)},${round(lng)}`;
  return `[out:json][timeout:25];(nwr(${around})["amenity"="parking"]["access"!~"^(${BARRED.join("|")})$"];way(${around})["highway"][~"^(${ROAD_KEYS.join("|")}):conditional$"~"no ?@"];);out meta center;`;
};

const day = (element: Record<string, unknown>) => {
  const value = text(element.timestamp).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
};

function readElement(raw: unknown, from: LatLng): Parking[] {
  const element = object(raw);
  const tags = object(element.tags);
  const { type } = element;
  const id = number(element.id);
  if ((type !== "node" && type !== "way" && type !== "relation") || id === null) return [];
  const position = object(type === "node" ? element : element.center);
  const lat = number(position.lat);
  const lng = number(position.lon);
  if (tags.amenity !== "parking" || lat === null || lng === null || !isOpen(tags)) return [];
  const maxheight = text(tags.maxheight);
  return [{
    id, type, lat, lng,
    access: text(tags.access) || null,
    name: text(tags.name) || null,
    distanceM: haversineM({ lat: from.lat, lon: from.lng }, { lat, lon: lng }),
    fee: text(tags.fee) || null,
    capacity: text(tags.capacity) || null,
    ele: text(tags.ele) || null,
    maxheight: maxheight && maxheight !== "default" && maxheight !== "none" ? maxheight : null,
    hours: text(tags.opening_hours) || null,
    conditions: PARKING_CONDITIONS.flatMap((key) => (text(tags[key]) ? [{ key, value: text(tags[key]) }] : [])),
    modified: day(element),
  }];
}

/** `null` : réponse illisible, à ne pas confondre avec un secteur sans parking. */
export function parseParkings(json: unknown, from: LatLng): Parking[] | null {
  const { elements } = object(json);
  return Array.isArray(elements) ? elements.flatMap((raw) => readElement(raw, from)).sort((a, b) => a.distanceM - b.distanceM) : null;
}


export type RoadRestriction = {
  /** Nom, sinon ref ; `null` si la route n'en porte pas. */
  label: string | null;
  key: string;
  value: string;
  modified: string | null;
};

/** Routes proches qui déclarent « no @ … » : une ligne par nom (ou ref) et valeur, la plus récente gardée. `null` : réponse illisible. */
export function parseRoadRestrictions(json: unknown): RoadRestriction[] | null {
  const { elements } = object(json);
  if (!Array.isArray(elements)) return null;
  const kept = new Map<string, RoadRestriction>();
  for (const raw of elements) {
    const element = object(raw);
    const tags = object(element.tags);
    if (element.type !== "way" || !text(tags.highway) || tags.amenity === "parking") continue;
    const key = ROAD_KEYS.map((name) => `${name}:conditional`).find((name) => NO_AT.test(text(tags[name])));
    if (!key) continue;
    const label = text(tags.name) || text(tags.ref) || null;
    const value = text(tags[key]);
    const entry = { label, key, value, modified: day(element) };
    const id = `${label ?? `way-${number(element.id)}`}|${key}|${value}`;
    const before = kept.get(id);
    if (!before || (entry.modified ?? "") > (before.modified ?? "")) kept.set(id, entry);
  }
  return [...kept.values()].sort((a, b) => (a.label === null ? 1 : b.label === null ? -1 : a.label.localeCompare(b.label, "fr")));
}

/** Altitudes en mètres : un nombre nu, sinon on ne devine pas. */
const meters = (value: string | number | null) => {
  if (value === null || (typeof value === "string" && !/^\d+([.,]\d+)?$/.test(value.trim()))) return null;
  const parsed = typeof value === "number" ? value : Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Temps minimal à pied du parking au départ, à vol d'oiseau : le chemin réel est plus long.
 * Le dénivelé n'entre que si les deux altitudes sont connues.
 */
export function walkToStart(distanceM: number, parkingEle: string | number | null, startEle: number | null) {
  const from = meters(parkingEle);
  const to = meters(startEle);
  const withElevation = from !== null && to !== null;
  const climb = withElevation ? to - from : 0;
  return { minutes: walkingMinutes(distanceM, Math.max(climb, 0), Math.max(-climb, 0), DEFAULT_PACE), withElevation };
}

export function trackStart(segments: Array<{ points: Array<{ lat: number; lon: number; ele?: number | null }> }>): Start | null {
  const first = segments.find((segment) => segment.points.length > 0)?.points[0];
  return first ? { lat: first.lat, lng: first.lon, ele: first.ele ?? null } : null;
}
