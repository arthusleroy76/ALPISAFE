/**
 * Points de passage de camptocamp utiles à une sortie : refuges, gîtes, abris, bivouacs, points d'eau et accès.
 * Contenu collaboratif sous CC BY-SA. Ces fiches restent séparées de celles de refuges.info : jamais fusionnées.
 */
import { contributors, lastModified } from "./c2c";
import { plainText } from "./c2c-text";
import { toMercatorBbox, toWgs84, type Bbox } from "@/shared/geo/geo";
import { number, object, text } from "@/shared/validation/read";

export const WAYPOINT_TYPES = ["hut", "gite", "shelter", "bivouac", "waterpoint", "access"] as const;
export type WaypointType = (typeof WAYPOINT_TYPES)[number];
/** Plafond de l'API par demande : au-delà, la liste est annoncée incomplète. */
export const WAYPOINTS_LIMIT = 100;

export type Waypoint = {
  id: number; type: WaypointType; name: string; lat: number; lng: number;
  /** `null` : non renseigné. */
  altitude: number | null;
};
export type WaypointDetails = Waypoint & {
  capacity: number | null; capacityStaffed: number | null; custodianship: string | null;
  /** Sur place hors gardiennage ; `null` : non renseigné. */
  unstaffed: { matress: boolean | null; blanket: boolean | null; gas: boolean | null; heating: boolean | null };
  phone: string | null; url: string | null;
  /** Accès seulement. */
  elevationMin: number | null; publicTransport: string | null; snowClearance: string | null; liftAccess: boolean | null; parkingFee: string | null;
  modified: string | null; authors: string[]; textLang: string;
  texts: Array<{ key: "access_period" | "access" | "summary" | "description"; text: string }>;
};

export function c2cWaypointsUrl(base: string, area: Bbox): string {
  const bbox = toMercatorBbox(area).map(Math.round).join(",");
  return `${base}/waypoints?${new URLSearchParams({ bbox, wtyp: WAYPOINT_TYPES.join(","), limit: String(WAYPOINTS_LIMIT), pl: "fr" })}`;
}

export const c2cWaypointUrl = (base: string, id: number) => `${base}/waypoints/${id}?pl=fr`;

const yesNo = (value: unknown) => (typeof value === "boolean" ? value : null);
const word = (value: unknown) => text(value) || null;

function webLink(value: unknown): string | null {
  try {
    const url = new URL(text(value));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function locale(document: Record<string, unknown>) {
  const locales = Array.isArray(document.locales) ? document.locales.map(object) : [];
  return locales.find((l) => l.lang === "fr") ?? locales[0] ?? {};
}

function readWaypoint(raw: unknown): Waypoint | null {
  const document = object(raw);
  const id = number(document.document_id);
  const type = WAYPOINT_TYPES.find((known) => known === document.waypoint_type);
  const name = text(locale(document).title);
  let point: unknown;
  try {
    point = object(JSON.parse(text(object(document.geometry).geom))).coordinates;
  } catch {
    return null;
  }
  const [x, y] = Array.isArray(point) ? point.map(number) : [];
  if (id === null || !type || !name || x == null || y == null) return null;
  const { lat, lon } = toWgs84(x, y);
  return { id, type, name, lat, lng: lon, altitude: number(document.elevation) };
}

/** `null` : réponse illisible, à ne pas confondre avec une zone sans point. */
export function parseC2cWaypoints(json: unknown): { points: Waypoint[]; truncated: boolean } | null {
  const { documents, total } = object(json);
  if (!Array.isArray(documents)) return null;
  return {
    points: documents.map(readWaypoint).filter((point): point is Waypoint => point !== null),
    truncated: (number(total) ?? 0) > documents.length,
  };
}

export function parseC2cWaypoint(json: unknown, history: unknown): WaypointDetails | null {
  const point = readWaypoint(json);
  if (!point) return null;
  const d = object(json);
  const l = locale(d);
  return {
    ...point,
    capacity: number(d.capacity), capacityStaffed: number(d.capacity_staffed), custodianship: word(d.custodianship),
    unstaffed: { matress: yesNo(d.matress_unstaffed), blanket: yesNo(d.blanket_unstaffed), gas: yesNo(d.gas_unstaffed), heating: yesNo(d.heating_unstaffed) },
    phone: word(d.phone), url: webLink(d.url),
    elevationMin: number(d.elevation_min), publicTransport: word(d.public_transportation_rating), snowClearance: word(d.snow_clearance_rating),
    liftAccess: yesNo(d.lift_access), parkingFee: word(d.parking_fee),
    modified: lastModified(history), authors: contributors(history), textLang: text(l.lang) || "fr",
    texts: (["access_period", "access", "summary", "description"] as const).flatMap((key) => {
      const body = plainText(l[key]);
      return body ? [{ key, text: body }] : [];
    }),
  };
}
