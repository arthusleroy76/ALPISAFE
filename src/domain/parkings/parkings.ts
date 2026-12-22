/**
 * Parkings d'OpenStreetMap (ODbL), lus par Overpass à la demande. Seul ce que les contributeurs ont
 * déclaré est repris : ni places libres, ni fermeture de route, ni temps d'accès.
 */
import { number, object, text } from "../routes/read";
import { haversineM } from "../track/stats";

export const PARKING_RADIUS_M = 1500;

export type LatLng = { lat: number; lng: number };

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

/** Sans limite de nombre : Overpass couperait par identifiant et pourrait perdre le plus proche. */
export const parkingQuery = ({ lat, lng }: LatLng) =>
  `[out:json][timeout:25];nwr(around:${PARKING_RADIUS_M},${round(lat)},${round(lng)})["amenity"="parking"]["access"!~"^(${BARRED.join("|")})$"];out meta center;`;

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
  const day = text(element.timestamp).slice(0, 10);
  return [{
    id, type, lat, lng,
    access: text(tags.access) || null,
    name: text(tags.name) || null,
    distanceM: haversineM({ lat: from.lat, lon: from.lng }, { lat, lon: lng }),
    fee: text(tags.fee) || null,
    capacity: text(tags.capacity) || null,
    ele: text(tags.ele) || null,
    maxheight: maxheight && maxheight !== "default" && maxheight !== "none" ? maxheight : null,
    modified: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null,
  }];
}

/** `null` : réponse illisible, à ne pas confondre avec un secteur sans parking. */
export function parseParkings(json: unknown, from: LatLng): Parking[] | null {
  const { elements } = object(json);
  return Array.isArray(elements) ? elements.flatMap((raw) => readElement(raw, from)).sort((a, b) => a.distanceM - b.distanceM) : null;
}

export function trackStart(segments: Array<{ points: Array<{ lat: number; lon: number }> }>): LatLng | null {
  const first = segments.find((segment) => segment.points.length > 0)?.points[0];
  return first ? { lat: first.lat, lng: first.lon } : null;
}
