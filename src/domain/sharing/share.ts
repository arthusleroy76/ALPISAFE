import type { TrackSegment } from "../gpx/types";
import type { LiveTrackState } from "../track/live";

/** Durées proposées pour un partage ; la base refuse tout ce qui dépasse trois jours. */
export const SHARE_DURATIONS = [
  { id: "4h", hours: 4 },
  { id: "12h", hours: 12 },
  { id: "24h", hours: 24 },
  { id: "72h", hours: 72 },
] as const;

export type ShareDurationId = (typeof SHARE_DURATIONS)[number]["id"];

export const shareDurationHours = (id: string): number | null => SHARE_DURATIONS.find((duration) => duration.id === id)?.hours ?? null;

/**
 * `batch` : points par envoi (la base en accepte 200 au plus) ; `refreshMs` : relecture par les proches ;
 * `staleAfterMs` : au-delà, le dernier point est dit ancien ; `gapMs` : au-delà, aucun trait ne relie deux points.
 */
export const SHARE_LIMITS = { batch: 100, refreshMs: 30_000, staleAfterMs: 15 * 60_000, gapMs: 10 * 60_000, linkMaxLength: 300, futureToleranceMs: 5 * 60_000 } as const;

const GARMIN_HOSTS = { livetrack: "livetrack.garmin.com", mapshare: "share.garmin.com" } as const;
export type GarminLinkKind = keyof typeof GARMIN_HOSTS;

/** Un lien Garmin est facultatif ; rempli, il doit être en https, sur le domaine officiel du bon service, sans identifiants. */
export function garminLink(kind: GarminLinkKind, input: string): { ok: true; url: string | null } | { ok: false } {
  const text = input.trim();
  if (text === "") return { ok: true, url: null };
  if (text.length > SHARE_LIMITS.linkMaxLength) return { ok: false };
  try {
    const url = new URL(text);
    if (url.protocol !== "https:" || url.hostname !== GARMIN_HOSTS[kind] || url.username || url.password || url.port) return { ok: false };
    return { ok: true, url: url.toString() };
  } catch {
    return { ok: false };
  }
}

/** Le jeton : 32 octets aléatoires en base64url, soit 43 caractères. */
export const isShareToken = (value: string): boolean => /^[A-Za-z0-9_-]{43}$/.test(value);

export const shareUrl = (origin: string, token: string): string => `${origin}/fr/suivi#${token}`;

export function shareTokenFromHash(hash: string): string | null {
  const token = hash.startsWith("#") ? hash.slice(1) : hash;
  return isShareToken(token) ? token : null;
}

/** Un point en route vers le serveur, ou revenu de lui. */
export type SharedPoint = { lat: number; lon: number; accuracyM: number | null; measuredAt: string; receivedAt: string };
export type OutgoingPoint = { lat: number; lon: number; accuracyM: number | null; measuredAt: string };

/**
 * La file d'envoi se lit dans la trace locale : tout point mesuré après le dernier envoyé reste à envoyer,
 * dans l'ordre, un seul par instant de mesure (la base refuse aussi le doublon).
 */
export function pendingSharePoints(track: LiveTrackState, sentThroughMs: number, limit: number, nowMs: number = Date.now()): OutgoingPoint[] {
  const byTime = new Map<number, OutgoingPoint>();
  for (const segment of track.segments) {
    for (const point of segment.points) {
      const time = Date.parse(point.time);
      if (time <= sentThroughMs || byTime.has(time) || !isSendable(point, time, nowMs)) continue;
      byTime.set(time, { lat: point.lat, lon: point.lon, accuracyM: point.accuracyM, measuredAt: point.time });
    }
  }
  return [...byTime.entries()].sort((a, b) => a[0] - b[0]).slice(0, limit).map(([, point]) => point);
}

/** Mêmes bornes que la base : un point qu'elle refuserait ne doit jamais bloquer la file derrière lui. */
function isSendable(point: { lat: number; lon: number; accuracyM: number | null }, timeMs: number, nowMs: number): boolean {
  if (!Number.isFinite(timeMs) || timeMs > nowMs + SHARE_LIMITS.futureToleranceMs) return false;
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon) || Math.abs(point.lat) > 90 || Math.abs(point.lon) > 180) return false;
  return point.accuracyM === null || (point.accuracyM >= 0 && point.accuracyM <= 100_000);
}

/**
 * Après une réponse « partage inactif » à un envoi, l'état de l'appareil suit celui du serveur (une pause décidée
 * pendant l'envoi, par exemple). Un partage terminé, révoqué ou absent ferme le partage local.
 */
export function reconcileShareState(serverState: string | null): "actif" | "pause" | null {
  return serverState === "actif" || serverState === "pause" ? serverState : null;
}

export type SharedStatus = "actif" | "pause" | "termine" | "expire" | "revoque" | "inconnu";
export type SharedView = { status: SharedStatus; serverNow: string; expiresAt: string | null; livetrack: string | null; mapshare: string | null; points: SharedPoint[] };

const STATUSES: readonly string[] = ["actif", "pause", "termine", "expire", "revoque", "inconnu"];
const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isIsoTime = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));

function readSharedPoint(value: unknown): SharedPoint | null {
  if (!Array.isArray(value)) return null;
  const [lat, lon, accuracy, measuredAt, receivedAt] = value as unknown[];
  if (!isFiniteNumber(lat) || !isFiniteNumber(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !isIsoTime(measuredAt) || !isIsoTime(receivedAt)) return null;
  return { lat, lon, accuracyM: isFiniteNumber(accuracy) ? accuracy : null, measuredAt, receivedAt };
}

/** Relit la réponse de `voir_partage` : une réponse illisible redevient `null`, jamais une position inventée. */
export function readSharedView(value: unknown): SharedView | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.etat !== "string" || !STATUSES.includes(raw.etat)) return null;
  const link = (kind: GarminLinkKind, text: unknown) => {
    const checked = typeof text === "string" ? garminLink(kind, text) : null;
    return checked?.ok ? checked.url : null;
  };
  const points = Array.isArray(raw.points) ? raw.points.map(readSharedPoint).filter((point): point is SharedPoint => point !== null) : [];
  return {
    status: raw.etat as SharedStatus,
    serverNow: isIsoTime(raw.maintenant) ? raw.maintenant : new Date(0).toISOString(),
    expiresAt: isIsoTime(raw.expire_le) ? raw.expire_le : null,
    livetrack: link("livetrack", raw.livetrack),
    mapshare: link("mapshare", raw.mapshare),
    points,
  };
}

/** L'heure du serveur à l'instant présent : l'horloge de l'appareil ne sert qu'à mesurer le temps écoulé depuis la réponse. */
export const sharedViewNowMs = (serverNowIso: string, fetchedAtLocalMs: number, nowLocalMs: number): number => Date.parse(serverNowIso) + (nowLocalMs - fetchedAtLocalMs);

export function latestSharedPoint(points: SharedPoint[]): SharedPoint | null {
  let latest: SharedPoint | null = null;
  for (const point of points) if (!latest || Date.parse(point.measuredAt) > Date.parse(latest.measuredAt)) latest = point;
  return latest;
}

export const sharedAgeMs = (point: SharedPoint, nowMs: number): number => nowMs - Date.parse(point.measuredAt);

export type SharedViewState = "active" | "stale" | "waiting" | "paused" | "ended" | "expired" | "revoked" | "unknown";

/** Un point ancien n'est jamais présenté comme un arrêt : seule la personne qui partage met fin au partage. */
export function sharedViewState(view: SharedView, nowMs: number): SharedViewState {
  if (view.status === "pause") return "paused";
  if (view.status === "termine") return "ended";
  if (view.status === "expire") return "expired";
  if (view.status === "revoque") return "revoked";
  if (view.status === "inconnu") return "unknown";
  const last = latestSharedPoint(view.points);
  if (!last) return "waiting";
  return sharedAgeMs(last, nowMs) > SHARE_LIMITS.staleAfterMs ? "stale" : "active";
}

/** Trait plein par tronçon continu : aucune ligne n'est tirée à travers une coupure de plus de 10 minutes. */
export function sharedSegments(points: SharedPoint[]): TrackSegment[] {
  const sorted = [...points].sort((a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt));
  const groups: SharedPoint[][] = [];
  for (const point of sorted) {
    const group = groups.at(-1);
    const previous = group?.at(-1);
    if (group && previous && Date.parse(point.measuredAt) - Date.parse(previous.measuredAt) <= SHARE_LIMITS.gapMs) group.push(point);
    else groups.push([point]);
  }
  return groups
    .filter((group) => group.length >= 2)
    .map((group) => ({ source: "track" as const, name: null, points: group.map((p) => ({ lat: p.lat, lon: p.lon, ele: null, time: p.measuredAt })) }));
}

export type ShareErrorLike = { message?: string; code?: string } | null | undefined;
export type ShareErrorKind = "ok" | "limite" | "frequence" | "inactif" | "clos" | "session" | "refuse" | "panne";

/** Traduit une erreur Postgrest ou réseau : une panne passagère ne se confond jamais avec un refus de la base. */
export function shareErrorKind(error: ShareErrorLike): ShareErrorKind {
  if (!error) return "ok";
  const message = error.message ?? "";
  if (error.code === "42501" || error.code === "PGRST301" || error.code === "PGRST302") return "session";
  if (error.code === "P0001") {
    if (message.includes("partages_limite")) return "limite";
    if (message.includes("partages_frequence")) return "frequence";
    if (message.includes("partage_inactif")) return "inactif";
    if (/partage_(clos|expire|introuvable)/.test(message)) return "clos";
    return "refuse";
  }
  if (error.code === "23514" || error.code === "22023" || error.code === "23505" || error.code === "22007") return "refuse";
  return "panne";
}
