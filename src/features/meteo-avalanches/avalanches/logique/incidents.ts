/**
 * Avalanches signalées aux services de l'Euregio et de Carinthie (`/api/incidents` d'avalanche.report, CC BY 4.0).
 * Seuls les champs listés ici sont lus : ceux sur les personnes, le degré estimé par l'observateur, les récits
 * et les photos ne le sont jamais. Rien n'est complété ni déduit : une valeur inconnue reste `null`.
 */
import { COMPASS_LABELS, type Compass } from "@/shared/geo/orientations";
import { haversineM } from "@/shared/trace/stats";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { inside, list, object, text, time } from "./common";
import type { Contours } from "./caaml";

type Box = [west: number, south: number, east: number, north: number];

/** Les quatre régions couvertes par la licence ; rectangles englobant leurs micro-régions EAWS. */
export const INCIDENT_REGIONS = {
  "AT-07": { area: "Tyrol", service: "Lawinenwarndienst Tirol", box: [10.09, 46.65, 12.97, 47.75] },
  "IT-32-BZ": { area: "Haut-Adige", service: "Lawinenwarndienst Südtirol", box: [10.38, 46.21, 12.48, 47.1] },
  "IT-32-TN": { area: "Trentin", service: "Meteotrentino", box: [10.45, 45.67, 11.97, 46.54] },
  "AT-02": { area: "Carinthie", service: "LWD Kärnten", box: [12.65, 46.37, 15.07, 47.14] },
} satisfies Record<string, { area: string; service: string; box: Box }>;

export type IncidentRegion = keyof typeof INCIDENT_REGIONS;
export const INCIDENT_REGION_IDS = Object.keys(INCIDENT_REGIONS) as IncidentRegion[];
export const isIncidentRegion = (value: unknown): value is IncidentRegion => INCIDENT_REGION_IDS.includes(value as IncidentRegion);

export const OFFICIAL_INCIDENTS = "https://avalanche.report/incidents";
export const RADIUS_M = 25_000;
export const RECENT_MS = 7 * 86_400_000;

/** Les imports LAWIS enregistrés avant cette date sont exclus de la licence. */
const LICENCE_START = Date.UTC(2026, 9, 1);

/** L'interface range les événements par année de début de saison (1er octobre). */
export function seasonYear(now: number) {
  const date = new Date(now);
  return date.getUTCMonth() >= 9 ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
}

export const incidentsSince = (now: number) => Math.max(LICENCE_START, Date.UTC(seasonYear(now), 9, 1));

const TYPES = ["slab", "loose", "glide"] as const;
const SIZES = ["small", "small_medium", "medium", "medium_large", "large", "very_large", "extreme"] as const;
const TIME_ACCURACIES = ["exact", "PT15M", "PT30M", "PT1H", "PT2H", "PT4H", "PT6H", "P1D"] as const;
const DISTANCE_ACCURACIES = ["exact", "within15m", "within30m", "within50m", "within100m", "within250m", "within500m"] as const;
const TRIGGERS: Record<string, "spontane" | "declenche"> = { natural: "spontane", person: "declenche" };

export type Incident = {
  id: string; region: IncidentRegion; at: number; timeAccuracy: (typeof TIME_ACCURACIES)[number] | null;
  place: string | null; lat: number; lng: number; locationAccuracy: (typeof DISTANCE_ACCURACIES)[number] | null;
  elevation: number | null; elevationAccuracy: (typeof DISTANCE_ACCURACIES)[number] | null;
  aspect: string | null; aspectUncertain: boolean;
  type: (typeof TYPES)[number] | null; size: (typeof SIZES)[number] | null; trigger: "spontane" | "declenche" | null;
  publishedAt: number | null; url: string;
};
export type NearIncident = Incident & { distanceM: number };

const known = <T extends string>(values: readonly T[], value: unknown) => values.find((one) => one === value) ?? null;
const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** `null` : la réponse n'a pas la forme attendue. Un événement sans date ou sans position est écarté. */
export function parseIncidents(raw: unknown, region: IncidentRegion, since: number): Incident[] | null {
  if (!Array.isArray(raw)) return null;
  return list(raw).flatMap((event) => {
    const data = object(event.publicData);
    const [id, at, lat, lng] = [text(event.id), time(data.dateTime), number(data.latitude), number(data.longitude)];
    if (!id || at === null || at < since || lat === null || lng === null) return [];
    const aspect = text(data.startZoneAspect);
    return [{
      id, region, at, timeAccuracy: known(TIME_ACCURACIES, data.timeAccuracy),
      place: text(data.location).trim() || null, lat, lng, locationAccuracy: known(DISTANCE_ACCURACIES, data.locationAccuracy),
      elevation: number(data.startZoneElevation), elevationAccuracy: known(DISTANCE_ACCURACIES, data.startZoneElevationAccuracy),
      aspect: Object.hasOwn(COMPASS_LABELS, aspect) ? COMPASS_LABELS[aspect as Compass] : null,
      aspectUncertain: data.startZoneAspectAccuracy === "Uncertain",
      type: known(TYPES, data.avalancheType), size: known(SIZES, data.avalancheSize),
      trigger: TRIGGERS[text(data.trigger)] ?? null,
      publishedAt: time(event.publishedAt), url: `${OFFICIAL_INCIDENTS}?incident=${encodeURIComponent(id)}`,
    }];
  }).sort((a, b) => b.at - a.at);
}

const distance = (from: Point, to: Point) => haversineM({ lat: from.lat, lon: from.lng }, { lat: to.lat, lon: to.lng });

export const incidentsNear = (incidents: Incident[], point: Point): NearIncident[] =>
  incidents.map((incident) => ({ ...incident, distanceM: distance(point, incident) }))
    .filter((incident) => incident.distanceM <= RADIUS_M)
    .sort((a, b) => b.at - a.at);

const overlaps = ([w, s, e, n]: Box, [west, south, east, north]: Box) => w <= east && e >= west && s <= north && n >= south;

export const regionsInView = (view: Box) => INCIDENT_REGION_IDS.filter((id) => overlaps(INCIDENT_REGIONS[id].box as Box, view));

/** Régions dont le rectangle passe à moins de 25 km du point : une avalanche proche peut être de l'autre côté d'une limite. */
export function boxIncidentRegions({ lat, lng }: Point) {
  const dLat = RADIUS_M / 111_000;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  return regionsInView([lng - dLng, lat - dLat, lng + dLng, lat + dLat]);
}

/** La région du point, lue dans les contours des micro-régions EAWS ; `null` hors des quatre. */
export function incidentRegionAt(point: Point, contours: Contours): IncidentRegion | null {
  const found = Object.entries(contours).find(([, polygons]) =>
    polygons.some(([outline, ...holes]) => inside(outline, point) && !holes.some((hole) => inside(hole, point))))?.[0];
  return INCIDENT_REGION_IDS.find((id) => found?.startsWith(id)) ?? null;
}
