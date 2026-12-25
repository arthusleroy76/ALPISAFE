/**
 * Webcams de l'API de Windy : point demandé, demande et lecture de la réponse.
 * Conditions (offre gratuite) : `docs/sources-et-licences.md`.
 */
import { AREA_BOUNDS } from "@/shared/recherche-lieux/places";
import { haversineM } from "@/shared/trace/stats";

export type WebcamPoint = { lat: number; lng: number };
export type Webcam = {
  id: number; title: string; place: string; lat: number; lng: number;
  /** Adresse d'image fournie par Windy, valable quelques minutes. */
  image: string;
  /** Page de la webcam chez Windy : chaque image y renvoie. */
  page: string;
  /** Date de la dernière image, `null` si elle n'est pas lisible. */
  updatedAt: number | null;
};
export type NearWebcam = Webcam & { distanceM: number };
export type WebcamsAnswer = { status: "ok"; webcams: Webcam[]; total: number; receivedAt: number } | { status: "busy" } | { status: "failed" };

export const WEBCAM_RADIUS_KM = 15;
export const WEBCAM_LIMIT = 20;
const OLD_AFTER_MS = 3 * 3_600_000;

/** Le point est arrondi au centième de degré (environ 1 km) avant tout envoi. */
export function askedPoint(lat: string | number | null, lng: string | number | null): WebcamPoint | null {
  const round = (value: string | number | null) => (value === null || value === "" ? Number.NaN : Math.round(Number(value) * 100) / 100);
  const point = { lat: round(lat), lng: round(lng) };
  // Alpes et Pyrénées, les emprises de la recherche de lieux : le relais ne sert à rien d'autre.
  const covered = Object.values(AREA_BOUNDS).some(({ west, south, east, north }) => point.lat >= south && point.lat <= north && point.lng >= west && point.lng <= east);
  return covered ? point : null;
}

export function windyUrl(base: string, { lat, lng }: WebcamPoint): string {
  return `${base}/webcams/api/v3/webcams?${new URLSearchParams({ nearby: `${lat},${lng},${WEBCAM_RADIUS_KM}`, include: "images,location,urls", limit: String(WEBCAM_LIMIT), lang: "fr" })}`;
}

type Raw = Record<string, unknown>;
const object = (value: unknown): Raw => (value && typeof value === "object" ? (value as Raw) : {});
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Image ou page : servie en https par windy.com, sinon écartée. */
function windyAddress(value: unknown): string | null {
  try {
    const url = new URL(text(value));
    return url.protocol === "https:" && (url.hostname === "windy.com" || url.hostname.endsWith(".windy.com")) ? url.href : null;
  } catch {
    return null;
  }
}

function readWebcam(raw: unknown): Webcam | null {
  const webcam = object(raw);
  const location = object(webcam.location);
  const [lat, lng] = [location.latitude, location.longitude];
  const image = windyAddress(object(object(webcam.images).current).preview);
  const page = windyAddress(object(webcam.urls).detail);
  const title = text(webcam.title);
  if (webcam.status !== "active" || typeof webcam.webcamId !== "number" || typeof lat !== "number" || typeof lng !== "number" || !image || !page || !title) return null;
  const updatedAt = Date.parse(text(webcam.lastUpdatedOn));
  return { id: webcam.webcamId, title, place: text(location.city), lat, lng, image, page, updatedAt: Number.isFinite(updatedAt) ? updatedAt : null };
}

/** `null` : réponse illisible, à ne pas confondre avec une zone sans webcam. */
export function parseWebcams(json: unknown): { webcams: Webcam[]; total: number } | null {
  const { webcams, total } = object(json);
  if (!Array.isArray(webcams)) return null;
  return { webcams: webcams.map(readWebcam).filter((webcam): webcam is Webcam => webcam !== null), total: typeof total === "number" ? total : webcams.length };
}

export const isOld = (updatedAt: number | null, now: number) => updatedAt === null || now - updatedAt > OLD_AFTER_MS;

export function webcamsNear(webcams: Webcam[], point: WebcamPoint): NearWebcam[] {
  return webcams
    .map((webcam) => ({ ...webcam, distanceM: haversineM({ lat: point.lat, lon: point.lng }, { lat: webcam.lat, lon: webcam.lng }) }))
    .sort((a, b) => a.distanceM - b.distanceM);
}
