/**
 * Événements routiers publiés par les gestionnaires : ni l'état d'une route, ni une liste complète.
 * Une absence d'événement ne dit rien.
 */
import { isInIgnCoverage } from "@/features/carte/logique/basemap";
import { haversineM } from "@/shared/trace/stats";

/** Choix d'AlpiSafe, écrit à l'écran : aucune source ne dit jusqu'où regarder. */
export const RADIUS_KM = 30;
/** Seuils de fraîcheur du fichier Bison Futé : choix d'AlpiSafe, non sourcés. */
export const FILE_OLD_MS = 2 * 3_600_000;
export const FILE_HIDDEN_MS = 6 * 3_600_000;

export type LatLng = { lat: number; lng: number };

export type NatureKey =
  | "winterClosed" | "closed" | "laneClosed" | "alternating" | "contraflow" | "narrowed" | "weight" | "detour" | "entryClosed" | "exitClosed"
  | "speed" | "works" | "stoppedVehicle" | "accident" | "snowBlocked" | "weather" | "rockfall" | "subsidence" | "surface" | "obstacle"
  | "animals" | "overtaking" | "event" | "pass" | "roadState" | "restriction" | "nightClosed" | "severalPasses" | "hindrance" | "other";

export type RoadEvent = {
  id: string;
  source: "bison" | "bolzano" | "navarre";
  natures: NatureKey[];
  road: string | null;
  place: string | null;
  /** Textes de l'émetteur, dans sa langue, un paragraphe chacun. */
  text: string[];
  lang: "fr" | "it" | "de" | "es";
  /** Valeurs de liste fermée de l’émetteur, telles quelles : la traduction est faite à l’affichage. */
  terms?: string[];
  start: number | null;
  /** Instant après lequel l'événement est fini ; `null` : aucune fin publiée. */
  end: number | null;
  /** Fin telle que publiée, pour l'affichage. */
  endAt: number | null;
  /** Créneaux écrits par l'émetteur (« uniquement de jour »). */
  periods: string | null;
  published: number | null;
  emitter: string | null;
  points: LatLng[];
};

export type NearbyEvent = RoadEvent & { distanceM: number; planned: boolean };

/** Au-delà, un texte d'émetteur est coupé au mot, et l'écran le dit. */
const TEXT_MAX = 1500;

export function clip(text: string) {
  if (text.length <= TEXT_MAX) return text;
  const head = text.slice(0, TEXT_MAX);
  return `${head.slice(0, Math.max(head.lastIndexOf(" "), head.lastIndexOf("\n")) || TEXT_MAX).trimEnd()}… (texte coupé)`;
}

export const distanceM = (from: LatLng, to: LatLng) => haversineM({ lat: from.lat, lon: from.lng }, { lat: to.lat, lon: to.lng });

export const isOver = (event: { end: number | null }, now: number) => event.end !== null && event.end <= now;

const YEAR_MS = 365 * 86_400_000;
const CLOSURES: NatureKey[] = ["closed", "winterClosed", "nightClosed", "severalPasses"];
/** L'étiquette ne suffit pas : une fermeture est parfois publiée comme une gêne ou un simple col. */
const CLOSED = /chius|gesperrt|sperre/i;

/** Une restriction permanente de Bolzano, vieille d'années, ne doit pas passer devant ce qui vient d'arriver. */
const isLongStanding = (event: RoadEvent, now: number) =>
  event.source === "bolzano" && event.end === null && event.start !== null && event.start < now - YEAR_MS && !event.natures.some((nature) => CLOSURES.includes(nature)) && !event.text.some((paragraph) => CLOSED.test(paragraph));

/** La Navarre date l'incident du jour, sans heure utile : il n'est « prévu » qu'à partir du lendemain, minuit à Madrid compris. */
const DAY_ONLY_MARGIN_MS = 14 * 3_600_000;
const isPlanned = (event: RoadEvent, now: number) => event.start !== null && event.start - (event.source === "navarre" ? DAY_ONLY_MARGIN_MS : 0) > now;

export function nearbyEvents(events: RoadEvent[], from: LatLng, now: number): NearbyEvent[] {
  return events
    .filter((event) => !isOver(event, now))
    .map((event) => ({ ...event, distanceM: Math.min(...event.points.map((point) => distanceM(from, point))), planned: isPlanned(event, now) }))
    .filter((event) => event.distanceM <= RADIUS_KM * 1000)
    .sort((a, b) => Number(isLongStanding(a, now)) - Number(isLongStanding(b, now)) || a.distanceM - b.distanceM);
}

export function fileAge(publishedAt: number, now: number): "fresh" | "old" | "hidden" {
  const age = now - publishedAt;
  return age > FILE_HIDDEN_MS ? "hidden" : age > FILE_OLD_MS ? "old" : "fresh";
}

/** La province de Bolzano, élargie d'environ le rayon de recherche. */
const BOLZANO = { south: 45.95, north: 47.37, west: 9.99, east: 12.87 };

/** La Navarre, élargie d'environ le rayon de recherche. */
const NAVARRE = { south: 41.63, north: 43.59, west: -2.87, east: -0.35 };

/** Sud, ouest, nord, est : les carreaux du fichier des cols (Alpes hors de France, Pyrénées espagnoles, Andorre), 2 km de recouvrement. */
export const COLS_TILES: [number, number, number, number][] = [
  [43.78, 6.48, 45.22, 8.32],
  [45.18, 5.98, 46.52, 8.02], [45.18, 7.98, 46.52, 10.02], [45.18, 9.98, 46.52, 12.02], [45.18, 11.98, 46.52, 14.02], [45.18, 13.98, 46.52, 15.02],
  [46.48, 5.98, 48.02, 8.02], [46.48, 7.98, 48.02, 10.02], [46.48, 9.98, 48.02, 12.02], [46.48, 11.98, 48.02, 14.02], [46.48, 13.98, 48.02, 16.52],
  [41.88, -2.02, 43.37, 0.52], [41.88, 0.48, 43.37, 3.32],
];

/** `osmPartial` : une partie du rayon, hors de France, sort de l'emprise du fichier. */
export type Sectors = { france: boolean; bolzano: boolean; navarre: boolean; osm: boolean; osmPartial: boolean };

const inTiles = ({ lat, lng }: LatLng) => COLS_TILES.some(([south, west, north, east]) => lat >= south && lat <= north && lng >= west && lng <= east);
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const BEARINGS = 16;

/** Sources à interroger : la France si le point ou son voisinage y touche, pour ne pas perdre l'autre côté d'un col frontière. */
export function sectorsFor({ lat, lng }: LatLng): Sectors {
  const dLat = RADIUS_KM / 111;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  const around = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => isInIgnCoverage(lng + x * dLng, lat + y * dLat)));
  const within = (box: typeof BOLZANO) => lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east;
  // Restrictions d'OpenStreetMap : dès que le cercle touche un carreau et déborde de la France, dont le côté est écarté du fichier.
  const touches = COLS_TILES.some(([south, west, north, east]) => distanceM({ lat, lng }, { lat: clamp(lat, south, north), lng: clamp(lng, west, east) }) <= RADIUS_KM * 1000);
  const osm = touches && around.includes(false);
  const ring = Array.from({ length: BEARINGS }, (_, i) => (2 * Math.PI * i) / BEARINGS).map((angle) => ({ lat: lat + dLat * Math.cos(angle), lng: lng + dLng * Math.sin(angle) }));
  const osmPartial = osm && ring.some((point) => !inTiles(point) && !isInIgnCoverage(point.lng, point.lat));
  return { france: around.includes(true), bolzano: within(BOLZANO), navarre: within(NAVARRE), osm, osmPartial };
}
